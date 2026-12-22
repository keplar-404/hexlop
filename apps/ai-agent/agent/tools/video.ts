// Paid: Ask mode confirms each call (agent.ts), 3 per user per day.
import { pickMediaModel, videoModelId } from "@repo/shared/models";
import {
	defineDynamic,
	defineWorkflowTool,
	type WorkflowStepToolContext,
} from "eve/tools";
import { sleep } from "eve/workflow";
import { z } from "zod";
import { appUserId } from "../lib/db";
import { saveBytes } from "../lib/files";
import { holdMedia, NO_CREDITS, openrouter, overQuota } from "../lib/media";
import { notInPlan } from "../lib/mode";
import { savedForModel } from "../lib/saved";

const POLLS = 80; // × 15 s = 20 minutes

const inputSchema = z.object({
	prompt: z.string().min(1).max(4000),
	seconds: z.number().int().min(2).max(15).default(5),
	resolution: z.enum(["480p", "720p", "1080p"]).default("480p"),
	aspectRatio: z.enum(["16:9", "9:16", "1:1"]).default("16:9"),
	model: videoModelId
		.optional()
		.describe("Omit: the user's pick in the prompt bar is used"),
});
type Input = z.infer<typeof inputSchema>;
type Failed = { error: string };

const tool = defineWorkflowTool({
	description:
		"Make a short video from a text prompt (paid; takes a few minutes). The user gets it at once as a download card; the result's `key` is its file id (download_file copies it to your computer). Describe the scene, camera and mood in `prompt`. Defaults: 5 s, 480p, 16:9; use higher resolution only when the user asks.",
	inputSchema,
	toModelOutput: savedForModel,
	async execute(input, ctx) {
		"use workflow";
		const job = await submit(ctx, input);
		if ("error" in job) return job;
		for (let i = 0; i < POLLS; i++) {
			await sleep("15s");
			const state = await poll(ctx, job.id, job.own);
			if (state.status === "completed") return await save(ctx, job.id, job.own);
			if (state.status === "failed")
				return { error: `The video failed: ${state.error ?? "unknown error"}` };
		}
		return { error: "The video took over 20 minutes, so I stopped waiting." };
	},
});

// Return errors, don't throw: a retried submit pays for a second video.
async function submit(
	ctx: WorkflowStepToolContext,
	input: Input,
): Promise<{ id: string; own: boolean } | Failed> {
	"use step";
	const userId = appUserId(ctx.session.auth.current);
	if (!userId) return { error: "Sign in to make videos." };
	if (await overQuota(userId, "video", 1))
		return {
			error: "You reached today's limit of 3 videos. Try again tomorrow.",
		};
	// A model of the user's own OpenRouter key: they pay OpenRouter, so no credits.
	// Loaded inside the step: the workflow bundle can't import node:crypto.
	const { parseMediaRef } = await import("@repo/shared/provider-media");
	const own = parseMediaRef(
		"video",
		ctx.session.auth.current?.attributes.video,
	);
	if (own) {
		const key = await ownKey(userId);
		if (typeof key !== "string") return key;
		try {
			const res = await openrouter(
				"videos",
				{
					model: own.model,
					prompt: input.prompt,
					duration: input.seconds,
					resolution: input.resolution,
					aspect_ratio: input.aspectRatio,
				},
				60_000,
				key,
			);
			if (!res.ok)
				return {
					error: `Video request failed (${res.status}): ${await res.text()}`,
				};
			const { id } = (await res.json()) as { id?: string };
			return id
				? { id, own: true }
				: { error: "The video service returned no job id." };
		} catch (error) {
			return { error: `Video request failed: ${String(error)}` };
		}
	}
	// The user's pick (checked again here) wins over the model's choice.
	const picked = videoModelId.safeParse(
		ctx.session.auth.current?.attributes.video,
	);
	const m = pickMediaModel("video", picked.success ? picked.data : input.model);
	const usd = input.seconds * m.price[input.resolution];
	const hold = await holdMedia(userId, usd);
	if (!hold) return { error: NO_CREDITS };
	try {
		const res = await openrouter("videos", {
			model: m.id,
			prompt: input.prompt,
			duration: input.seconds,
			resolution: input.resolution,
			aspect_ratio: input.aspectRatio,
		});
		if (!res.ok)
			return {
				error: `Video request failed (${res.status}): ${await res.text()}`,
			};
		const { id } = (await res.json()) as { id?: string };
		if (!id) return { error: "The video service returned no job id." };
		// Paid on submit, like OpenRouter; the job id makes a retried step pay once.
		await hold.pay(
			usd,
			`Video · ${m.id} · ${input.seconds}s ${input.resolution}`,
			`media:video:${id}`,
		);
		return { id, own: false };
	} catch (error) {
		return { error: `Video request failed: ${String(error)}` };
	} finally {
		await hold.free();
	}
}

// Read-only, so a retry is safe.
// The job's own key comes back from the database in each step, never through step state.
async function ownKey(userId: string): Promise<string | Failed> {
	const { catalog } = await import("@repo/shared/providers");
	const { ownCreds } = await import("../lib/own");
	const p = catalog.find((x) => x.id === "openrouter");
	if (!p) return { error: "OpenRouter isn't available." };
	const creds = await ownCreds(userId, p);
	if ("error" in creds) return creds;
	return creds.secret.apiKey ?? { error: "Your OpenRouter key is missing." };
}
async function keyFor(ctx: WorkflowStepToolContext, own: boolean) {
	if (!own) return undefined;
	const userId = appUserId(ctx.session.auth.current);
	const key = userId ? await ownKey(userId) : null;
	if (typeof key !== "string") throw new Error("Your OpenRouter key is gone.");
	return key;
}

async function poll(ctx: WorkflowStepToolContext, id: string, own: boolean) {
	"use step";
	const res = await openrouter(
		`videos/${encodeURIComponent(id)}`,
		undefined,
		60_000,
		await keyFor(ctx, own),
	);
	if (!res.ok) throw new Error(`Video status check failed (${res.status})`);
	return (await res.json()) as { status: string; error?: string };
}

async function save(ctx: WorkflowStepToolContext, id: string, own: boolean) {
	"use step";
	const res = await openrouter(
		`videos/${encodeURIComponent(id)}/content?index=0`,
		undefined,
		300_000,
		await keyFor(ctx, own),
	);
	if (!res.ok)
		return { error: `Downloading the video failed (${res.status}).` };
	const type =
		res.headers.get("content-type")?.split(";")[0].trim() || "video/mp4";
	const bytes = new Uint8Array(await res.arrayBuffer());
	return saveBytes(ctx, "video.mp4", type, bytes);
}

export default defineDynamic(notInPlan(tool));
