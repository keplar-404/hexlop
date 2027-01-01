import { falModel } from "@repo/shared/fal-models";
import { fitVideo } from "@repo/shared/video-fit";
import type { WorkflowStepToolContext } from "eve/tools";
import type { Input } from "../tools/video";
import { appUserId } from "./db";
import type { FalJob } from "./fal-job";
import { startFal } from "./fal-start";
import { overQuota } from "./media";
import { VIDEO_LIMIT } from "./video-job";

// Return errors, don't throw: a retried start pays for a second video.
export async function startFalVideo(
	ctx: WorkflowStepToolContext,
	input: Input,
	id: string,
): Promise<FalJob | { error: string }> {
	"use step";
	const userId = appUserId(ctx.session.auth.current);
	const m = falModel("video", id);
	if (!userId || !m) return { error: "Sign in to make videos." };
	if (await overQuota(userId, "video", 1)) return { error: VIDEO_LIMIT };
	const { prompt, seconds, resolution, aspectRatio } = fitVideo(m.id, input);
	return startFal(userId, {
		run: m.run,
		body: async () => ({
			prompt,
			duration: seconds,
			resolution,
			aspect_ratio: aspectRatio,
			...m.extra,
		}),
		usd: seconds * m.price[resolution],
		note: `Video · ${m.name} · ${seconds}s ${resolution}`,
		name: "video",
	});
}
