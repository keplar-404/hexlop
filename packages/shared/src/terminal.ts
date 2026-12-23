import { IDLE_MS, userDesktop } from "./computer";
import { ComputerMoving } from "./computer-boot";
import { wasCut } from "./computer-move";
import { pauseComputer } from "./computer-power";
import { computerRow, isMoving } from "./computer-state";
import { prepayComputer } from "./credit-holds";
import type { Db } from "./db";

// The terminal needs only a shell, not the desktop: skip userDesktop's stream setup
// (the computer panel's next userDesktop call does it). Measured on a powered-off
// hexlop-desktop: health check 2 s, pause 7-14 s, reboot 8 s, shell 0.3 s.
export async function terminalComputer(db: Db, userId: string) {
	const row = await computerRow(db, userId);
	if (isMoving(row)) throw new ComputerMoving();
	// userDesktop repairs it first.
	if (wasCut(row)) return (await userDesktop(db, userId)).sbx;
	await prepayComputer(db, userId, IDLE_MS);
	const { Sandbox, GuestUnresponsiveError } = await import("e2b");
	const id = row?.sandboxId;
	const reboot = () =>
		Sandbox.connect(id as string, { timeoutMs: IDLE_MS, onResume: "reboot" });
	const sbx = id
		? await Sandbox.connect(id, { timeoutMs: IDLE_MS }).catch((error) =>
				error instanceof GuestUnresponsiveError ? reboot() : null,
			)
		: null;
	// No computer yet, or gone on E2B's side: userDesktop creates or replaces it.
	if (!sbx) return (await userDesktop(db, userId)).sbx;
	// Shut down from inside (`poweroff`): E2B still says running but envd is gone.
	// Only a paused sandbox can reboot, so pause first.
	if (await sbx.isRunning({ requestTimeoutMs: 2_000 }).catch(() => false))
		return sbx;
	await pauseComputer(db, userId);
	return reboot();
}
