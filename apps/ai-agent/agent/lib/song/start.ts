import { cleanFileName } from "@repo/shared/files";
import { mediaModels } from "@repo/shared/models";
import type { WorkflowStepToolContext } from "eve/tools";
import { appUserId } from "../db";
import { falRun } from "../fal";
import type { FalJob } from "../fal-job";
import { startFal } from "../fal-start";
import { viewLink } from "../files";
import { overQuota } from "../media";
import { DAILY } from "../media-source";
import { SONG_ACTIONS, type SongInput } from "./input";
import { songPlan } from "./plan";

// The first one is only the default: with it the agent chooses.
const LYRIA = mediaModels.music.slice(1).map((m) => m.id);

// Return errors, don't throw: a retried start pays for a second song.
export async function startSong(
	ctx: WorkflowStepToolContext,
	input: SongInput,
): Promise<FalJob | { error: string }> {
	"use step";
	const userId = appUserId(ctx.session.auth.current);
	if (!userId) return { error: "Sign in to make music." };
	const picked = ctx.session.auth.current?.attributes.music;
	const { action, fileId } = input;
	if (
		(action === "song" || action === "instrumental") &&
		!fileId &&
		LYRIA.some((id) => id === picked)
	)
		return {
			error:
				"The user picked a Lyria model: make this with `media` (kind `music`). They can pick Mureka in the prompt bar.",
		};
	// viewLink also checks that the file is this user's.
	const file = fileId ? await viewLink(ctx, { fileId }) : null;
	if (file && "error" in file) return file;
	const plan = songPlan(input, picked, file?.type);
	if ("error" in plan) return plan;
	const want = plan.file;
	if (file && want && !want.types.test(file.type))
		return { error: `${action} can't read a ${file.type} file.` };
	if (file && want && file.size > want.max)
		return {
			error: `The file is over ${want.max / 1024 / 1024} MB. Make a smaller copy on your computer (ffmpeg to mp3), share it, and use that one.`,
		};
	if (await overQuota(userId, "song", 1)) return { error: DAILY };
	return startFal(userId, {
		run: plan.run,
		async body() {
			if (!file || !want) return plan.body;
			if (!want.purpose) return { ...plan.body, [want.field]: file.url };
			// Mureka works on files it was handed first.
			const up = await falRun<{ id: string }>(
				"mureka/api/files/upload",
				{ file_url: file.url, purpose: want.purpose },
				120_000,
			);
			return "error" in up ? up : { ...plan.body, [want.field]: up.id };
		},
		usd: plan.usd,
		note: `${SONG_ACTIONS[action]} · ${plan.run}`,
		name: cleanFileName(input.title) ?? "song",
	});
}
