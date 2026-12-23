import { type Size, templateOf } from "./computer-sizes";
import { IDLE_MS } from "./credit-holds";

// Its files are being copied to a new size (computer-resize.ts): agents wait, the app says so (409).
export class ComputerMoving extends Error {
	constructor() {
		super("Your computer is changing size. Try again in a minute.");
	}
}

// `movedFrom`: the computer it will replace, so a move cut short can be cleaned up (computer-move.ts).
export async function boot(
	userId: string,
	size: Size,
	timeoutMs = IDLE_MS,
	movedFrom?: string,
) {
	const { Sandbox } = await import("@e2b/desktop");
	return Sandbox.create(templateOf(size), {
		resolution: [1280, 800],
		timeoutMs,
		// No autoResume: traffic to its URL (the live view) would wake it without a credit hold.
		// Every wake goes through userDesktop (prepayComputer), which resumes it with connect().
		lifecycle: { onTimeout: "pause", autoResume: false },
		// Public: the firewall and stream token are the locks.
		network: { allowPublicTraffic: true },
		metadata: { userId, ...(movedFrom && { movedFrom }) },
	});
}
