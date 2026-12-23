import { setCapped } from "./capped";
import { agentName, userDesktop } from "./computer";
import { ComputerMoving } from "./computer-boot";
import type { Desktop } from "./computer-stream";
import { IDLE_MS, prepayComputer } from "./credit-holds";
import { OutOfCredits } from "./credits";
import type { Db } from "./db";

export const tail = (s: string, max: number) =>
	s.length > max ? `…(earlier output trimmed)\n${s.slice(-max)}` : s;

// Warm call skips the idle-timer reset; FRESH_MS is far below IDLE_MS.
export const FRESH_MS = 60_000;

export const MAX_WARM = 50;

// How long a step waits for room on a full computer (hexlop-agent exits 75) or for a size change.
const WAIT_MS = 90_000;

export const warm = new Map<
	string,
	{ sbx: Desktop; at: number; agents: Map<string, number> }
>();

export async function warmDesktop(db: Db, userId: string) {
	const now = Date.now();
	const hit = warm.get(userId);
	if (hit && now - hit.at < FRESH_MS) return hit;
	const { sbx } = await userDesktop(db, userId);
	const entry = {
		sbx,
		at: now,
		agents: hit?.agents ?? new Map<string, number>(),
	};
	warm.delete(userId);
	setCapped(warm, userId, entry, MAX_WARM);
	return entry;
}

// E2B turns the computer off IDLE_MS after the last call that reset its timer, even in the middle
// of a command. While one runs, each minute is paid for and resets it, so a long step finishes.
export function keepOn(
	db: Db,
	userId: string,
	sbx: Desktop,
	everyMs = FRESH_MS,
) {
	const t = setInterval(() => {
		prepayComputer(db, userId, IDLE_MS)
			.then(() => sbx.setTimeout(IDLE_MS))
			// Out of credits, or E2B didn't answer: the next minute asks again; until then it runs on.
			.catch(() => {});
	}, everyMs);
	return () => clearInterval(t);
}

export async function runOnComputer(
	db: Db,
	userId: string,
	sessionId: string,
	command: string,
	opts: {
		timeoutMs?: number;
		signal?: AbortSignal;
		stdin?: string;
	} = {},
) {
	const { CommandExitError } = await import("e2b");
	const name = agentName(sessionId);
	const result = (r: { exitCode: number; stdout: string; stderr: string }) => ({
		exitCode: r.exitCode,
		stdout: tail(r.stdout, 12_000),
		stderr: tail(r.stderr, 4_000),
	});
	const waitUntil = Date.now() + WAIT_MS;
	for (let attempt = 0; ; ) {
		let starting = true;
		let stop = () => {};
		// Input goes in as a heredoc with a random end marker (no shell quoting).
		const id = crypto.randomUUID().replaceAll("-", "");
		const path = `/tmp/hexlop-${id}.sh`;
		const script = `. /home/${name}/.hexlopenv\n{\n${command}\n} <<'HEXLOP_${id}'\n${opts.stdin ?? ""}\nHEXLOP_${id}\n`;
		try {
			const w = await warmDesktop(db, userId);
			stop = keepOn(db, userId, w.sbx);
			if ((w.agents.get(name) ?? 0) < Date.now() - FRESH_MS) {
				await w.sbx.commands.run(`hexlop-agent ${name}`, {
					user: "root",
					timeoutMs: 120_000,
				});
				w.agents.set(name, Date.now());
			}
			starting = false;
			await w.sbx.files.write(path, script, { user: name });
			return result(
				await w.sbx.commands.run(`bash ${path}; s=$?; rm -f ${path}; exit $s`, {
					user: name,
					// Default cwd is a home agents may not enter.
					cwd: `/home/${name}`,
					timeoutMs: opts.timeoutMs ?? 120_000,
					signal: opts.signal,
				}),
			);
		} catch (error) {
			const full =
				error instanceof ComputerMoving ||
				(starting &&
					error instanceof CommandExitError &&
					error.exitCode === 75);
			if (full && Date.now() < waitUntil && !opts.signal?.aborted) {
				await new Promise((r) => setTimeout(r, 5_000));
				continue;
			}
			// A desktop that didn't start (exit 4, e.g. the computer went away meanwhile) gets one more try.
			if (
				error instanceof CommandExitError &&
				(!starting || full || attempt > 0)
			)
				return result(error);
			if (error instanceof ComputerMoving || error instanceof OutOfCredits)
				throw error;
			// Paused, replaced, or connection broke: start over once.
			warm.delete(userId);
			if (attempt++ > 0 || opts.signal?.aborted) throw error;
		} finally {
			stop();
		}
	}
}
