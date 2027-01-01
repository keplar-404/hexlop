import type { WorkflowStepToolContext } from "eve/tools";
import { appUserId } from "./db";
import { falSubmit } from "./fal";
import type { FalJob } from "./fal-job";
import { heldMedia, holdMedia, NO_CREDITS } from "./media";

// Reserves the price, then hands the work to fal. Paid only when the result is saved (fal-job.ts): fal bills
// only what it made. Always our key, so the user's own OpenRouter key changes nothing here.
// `body` may cost us too (handing over a file), so it is made after the credits are reserved.
export async function startFal(
	userId: string,
	job: Pick<FalJob, "usd" | "note" | "name"> & {
		run: string;
		body: () => Promise<object>;
	},
): Promise<FalJob | { error: string }> {
	const { run, usd, note, name } = job;
	const hold = await holdMedia(userId, usd);
	if (!hold) return { error: NO_CREDITS };
	const body = await job.body();
	const sent =
		"error" in body
			? { error: String(body.error) }
			: await falSubmit(run, body);
	if ("error" in sent) {
		await hold.free();
		return sent;
	}
	return { ...sent, owner: hold.owner, usd, note, name };
}

// The credits `startFal` reserved, in a later step.
export function holdOf(ctx: WorkflowStepToolContext, job: FalJob) {
	const userId = appUserId(ctx.session.auth.current);
	if (!userId) throw new Error("No user");
	return heldMedia(userId, job.owner, job.usd);
}
