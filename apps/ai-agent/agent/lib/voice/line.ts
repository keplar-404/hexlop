import { agentName } from "@repo/shared/computer";
import { keepOn, warmDesktop } from "@repo/shared/computer-run";
import { onComputer } from "../computer";
import { db } from "../db";
import type { Ctx } from "../files";
import { FRAME } from "./ears";
import { LINE, SOUND_ON } from "./sound";

// Where a talk's sound goes: the agent's Chrome (below) or a meeting (../meeting/line.ts).
export type VoiceLine = {
	speaking: () => boolean;
	say: (pcm: Buffer) => unknown;
	hush: () => unknown;
	close: () => unknown;
};

// An open sound line to the agent's Chrome, both ways at once.
export async function openLine(
	ctx: Ctx,
	userId: string,
	onFrame: (pcm: Buffer) => void,
): Promise<VoiceLine> {
	const on = await onComputer(ctx, SOUND_ON);
	if (on.exitCode !== 0) throw new Error(`No sound: ${on.stderr.trim()}`);
	const { sbx } = await warmDesktop(db(), userId);
	const user = agentName(ctx.session.id);
	const path = `/home/${user}/.hexlop-line.py`;
	await sbx.files.write(path, LINE, { user });
	let half = "";
	const proc = await sbx.commands.run(
		`. /home/${user}/.hexlopenv; exec python3 ${path}`,
		{
			user,
			cwd: `/home/${user}`,
			background: true,
			stdin: true,
			timeoutMs: 0,
			retainOutput: false,
			onStdout: (data) => {
				const lines = (half + data).split("\n");
				half = lines.pop() ?? "";
				for (const line of lines) {
					const pcm = Buffer.from(line, "base64");
					if (pcm.length === FRAME) onFrame(pcm);
				}
			},
		},
	);
	const input = sbx.commands.streamInput(proc.pid, { timeoutMs: 0 });
	const letSleep = keepOn(db(), userId, sbx);
	// When what was sent so far has been said.
	let until = 0;
	return {
		speaking: () => Date.now() < until,
		say(pcm: Buffer) {
			until = Math.max(until, Date.now()) + pcm.length / 48;
			return input.send(`${pcm.toString("base64")}\n`).catch(() => {});
		},
		hush() {
			until = 0;
			return input.send("stop\n").catch(() => {});
		},
		async close() {
			letSleep();
			await input.close().catch(() => {});
			await proc.kill().catch(() => {});
		},
	};
}
