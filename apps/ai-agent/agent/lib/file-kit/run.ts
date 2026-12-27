import { dirname } from "node:path/posix";
import { overLimit } from "@repo/shared/rate-limit";
import { z } from "zod";
import { onComputer } from "../computer";
import { appUserId, db } from "../db";
import { r2ToComputer } from "../files";
import { type Ctx, shareMany } from "../files-share";
import { overQuota } from "../media";
import { KIT } from "./kit";

type Failed = { error: string };
const PER_MINUTE = 15;

const Answer = z.object({
	files: z.array(z.string()).default([]),
	pages: z.array(z.object({ big: z.string(), small: z.string() })).default([]),
	info: z.string().optional(),
	notes: z.array(z.string()).default([]),
	error: z.string().optional(),
});
export type Answer = z.infer<typeof Answer>;

// The last line is the kit's answer; packages may print above it.
export function answerOf(stdout: string): Answer | Failed {
	try {
		const last = stdout.trim().split("\n").pop() ?? "";
		const answer = Answer.parse(JSON.parse(last));
		return answer.error ? { error: answer.error } : answer;
	} catch {
		return { error: "The computer gave no answer. Try again." };
	}
}

// Asked before any work: a looping model or a spammer stops here, at no cost.
export async function tooMany(userId: string) {
	if (await overLimit(db(), `files-tool:${userId}`, PER_MINUTE, 60_000))
		return "Too many file jobs at once. Wait a minute and try again.";
	if (await overQuota(userId, "files", 1))
		return "You reached today's limit for file jobs. Try again tomorrow.";
	return null;
}

export async function runKit(ctx: Ctx, job: object): Promise<Answer | Failed> {
	const r = await onComputer(ctx, KIT, {
		stdin: JSON.stringify(job),
		timeoutMs: 600_000,
		signal: ctx.abortSignal,
	});
	if (r.exitCode === 6)
		return { error: "The file tools couldn't be set up. Try again." };
	// It never ran, e.g. the computer had no room: say why.
	if (r.exitCode !== 0 && !r.stdout.trim() && r.stderr.trim())
		return { error: r.stderr.trim().slice(-300) };
	return answerOf(r.stdout);
}

// Attached files (ids start with the user's prefix) are copied over, each into its own folder: two
// attachments can share a name. The kit deletes the copies when it is done.
export async function onPaths(ctx: Ctx, files: string[]) {
	const paths: string[] = [];
	const inbox: string[] = [];
	for (const file of files) {
		if (!file.startsWith("u/")) {
			paths.push(file);
			continue;
		}
		const folder = `.hexlop-in-${crypto.randomUUID().slice(0, 8)}`;
		const copy = await r2ToComputer(ctx, file, folder);
		if ("error" in copy) return copy;
		paths.push(copy.path);
		inbox.push(folder);
	}
	return { paths, inbox };
}

// What a tool answers: files given to the user, or left on the computer for the agent alone.
export async function deliver(ctx: Ctx, answer: Answer, give: boolean) {
	const { info, notes } = answer;
	if (!give) return { onComputer: answer.files, info, notes };
	const shared = await shareMany(ctx, answer.files);
	if ("error" in shared)
		return {
			error: `${shared.error} The files are on your computer: ${answer.files[0]}`,
		};
	return {
		files: shared.saved,
		folder: answer.files[0] && dirname(answer.files[0]),
		info,
		notes: [...notes, ...shared.failed],
	};
}

// One file job from start to end.
export async function fileJob(
	ctx: Ctx,
	job: { op: string } & Record<string, unknown>,
	files: string[],
	give: boolean,
) {
	const userId = appUserId(ctx.session.auth.current);
	if (!userId) return { error: "Sign in to work on files." };
	const stop = await tooMany(userId);
	if (stop) return { error: stop };
	const at = await onPaths(ctx, files);
	if ("error" in at) return at;
	const answer = await runKit(ctx, {
		...job,
		path: at.paths[0],
		paths: at.paths,
		inbox: at.inbox,
	});
	return "error" in answer ? answer : deliver(ctx, answer, give);
}
