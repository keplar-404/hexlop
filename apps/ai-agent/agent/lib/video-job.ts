import { pickMediaModel, videoModelId } from "@repo/shared/models";
import { fitVideo } from "@repo/shared/video-fit";
import type { WorkflowStepToolContext } from "eve/tools";
import type { Input } from "../tools/video";
import { appUserId } from "./db";
import { saveBytes } from "./files";
import { holdMedia, NO_CREDITS, openrouter, overQuota } from "./media";

export const POLLS = 80;
type Failed = { error: string };
// Return errors, don't throw: a retried submit pays for a second video.
export async function submit(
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
		input = fitVideo(own.model, input);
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
	input = fitVideo(m.id, input);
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

export async function poll(
	ctx: WorkflowStepToolContext,
	id: string,
	own: boolean,
) {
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

export async function save(
	ctx: WorkflowStepToolContext,
	id: string,
	own: boolean,
) {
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
