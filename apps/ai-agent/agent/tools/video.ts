// Paid: Ask mode confirms each call (agent.ts), 3 per user per day.
import { falModel } from "@repo/shared/fal-models";
import { videoModelId } from "@repo/shared/models";
import { defineDynamic, defineWorkflowTool } from "eve/tools";
import { sleep } from "eve/workflow";
import { z } from "zod";
import { falOn } from "../lib/fal";
import { finishFal } from "../lib/fal-job";
import { startFalVideo } from "../lib/fal-video";
import { notInPlan } from "../lib/mode";
import { savedForModel } from "../lib/saved";
import { POLLS, poll, save, submit } from "../lib/video-job";

// × 15 s = 20 minutes

const inputSchema = z.object({
	prompt: z.string().min(1).max(4000),
	seconds: z.number().int().min(2).max(15).default(5),
	resolution: z.enum(["480p", "720p", "1080p"]).default("480p"),
	aspectRatio: z.enum(["16:9", "9:16", "1:1"]).default("16:9"),
	model: videoModelId
		.optional()
		.describe("Omit: the user's pick in the prompt bar is used"),
});
export type Input = z.infer<typeof inputSchema>;

const tool = defineWorkflowTool({
	description:
		"Make a short video from a text prompt (paid; takes a few minutes). The user gets it at once as a download card; the result's `key` is its file id (download_file copies it to your computer). Describe the scene, camera and mood in `prompt`. Defaults: 5 s, 480p, 16:9; use higher resolution only when the user asks.",
	inputSchema,
	toModelOutput: savedForModel,
	async execute(input, ctx) {
		"use workflow";
		const fal = falModel("video", ctx.session.auth.current?.attributes.video);
		if (fal && falOn()) {
			const started = await startFalVideo(ctx, input, fal.id);
			return "error" in started ? started : await finishFal(ctx, started);
		}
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

export default defineDynamic(notInPlan(tool));
