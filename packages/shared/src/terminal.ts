import { eq } from "drizzle-orm";
import { IDLE_MS, pauseComputer, userDesktop } from "./computer";
import { prepayComputer } from "./credits";
import type { Db } from "./db";
import { userComputer } from "./schema";

// The terminal needs only a shell, not the desktop: skip userDesktop's stream setup
// (the computer panel's next userDesktop call does it). Measured on a powered-off
// k4-desktop: health check 2 s, pause 7-14 s, reboot 8 s, shell 0.3 s.
export async function terminalComputer(db: Db, userId: string, via: string) {
	await prepayComputer(db, userId, IDLE_MS, via);
	const [row] = await db
		.select({ sandboxId: userComputer.sandboxId })
		.from(userComputer)
		.where(eq(userComputer.userId, userId));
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
	if (!sbx) return (await userDesktop(db, userId, via)).sbx;
	// Shut down from inside (`poweroff`): E2B still says running but envd is gone.
	// Only a paused sandbox can reboot, so pause first.
	if (await sbx.isRunning({ requestTimeoutMs: 2_000 }).catch(() => false))
		return sbx;
	await pauseComputer(db, userId);
	return reboot();
}
