import { agentName, userDesktop } from "./computer";
import type { Desktop } from "./computer-stream";
import type { Db } from "./db";

export const tail = (s: string, max: number) =>
	s.length > max ? `…(earlier output trimmed)\n${s.slice(-max)}` : s;

// Warm call skips the idle-timer reset; FRESH_MS is far below IDLE_MS.
export const FRESH_MS = 60_000;

export const MAX_WARM = 50;

export const warm = new Map<
	string,
	{ sbx: Desktop; at: number; agents: Map<string, number> }
>();

export async function warmDesktop(db: Db, userId: string, via: string) {
	const now = Date.now();
	const hit = warm.get(userId);
	if (hit && now - hit.at < FRESH_MS) return hit;
	const { sbx } = await userDesktop(db, userId, via);
	const entry = {
		sbx,
		at: now,
		agents: hit?.agents ?? new Map<string, number>(),
	};
	warm.delete(userId);
	if (warm.size >= MAX_WARM) {
		const oldest = warm.keys().next().value;
		if (oldest !== undefined) warm.delete(oldest);
	}
	warm.set(userId, entry);
	return entry;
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
		via?: string;
	} = {},
) {
	const { CommandExitError } = await import("e2b");
	const name = agentName(sessionId);
	const result = (r: { exitCode: number; stdout: string; stderr: string }) => ({
		exitCode: r.exitCode,
		stdout: tail(r.stdout, 12_000),
		stderr: tail(r.stderr, 4_000),
	});
	for (let attempt = 0; ; attempt++) {
		// Input goes in as a heredoc with a random end marker (no shell quoting).
		const id = crypto.randomUUID().replaceAll("-", "");
		const path = `/tmp/k4-${id}.sh`;
		const script = `. /home/${name}/.k4env\n{\n${command}\n} <<'K4_${id}'\n${opts.stdin ?? ""}\nK4_${id}\n`;
		const w = await warmDesktop(db, userId, opts.via ?? `Agent · ${sessionId}`);
		try {
			if ((w.agents.get(name) ?? 0) < Date.now() - FRESH_MS) {
				await w.sbx.commands.run(`k4-agent ${name}`, {
					user: "root",
					timeoutMs: 120_000,
				});
				w.agents.set(name, Date.now());
			}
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
			if (error instanceof CommandExitError) return result(error);
			// Paused, replaced, or connection broke: start over once.
			warm.delete(userId);
			if (attempt > 0 || opts.signal?.aborted) throw error;
		}
	}
}
