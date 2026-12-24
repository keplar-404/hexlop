import { eq } from "drizzle-orm";
import type { Db } from "./db";
import { userComputer } from "./schema";

// The user's computer, if they have one. Server only: the row holds its stream password.
export async function computerRow(db: Db, userId: string) {
	const [row] = await db
		.select()
		.from(userComputer)
		.where(eq(userComputer.userId, userId));
	return row;
}

export const sandboxOf = async (db: Db, userId: string) =>
	(await computerRow(db, userId))?.sandboxId;

// Its files are being copied to a new size (computer-resize.ts).
export const isMoving = (row?: { movingUntil: Date | null }) =>
	!!row?.movingUntil && row.movingUntil > new Date();

export async function computerOn(db: Db, userId: string) {
	const sandboxId = await sandboxOf(db, userId);
	return !!sandboxId && (await powerOf(sandboxId, userId)) === "running";
}

// Asks E2B only, no database. undefined: it's gone, E2B didn't answer, or it isn't this user's
// (the owner is written on the computer when it's made, computer-boot.ts).
export async function powerOf(sandboxId: string, userId: string) {
	const { Sandbox } = await import("e2b");
	const info = await Sandbox.getInfo(sandboxId).catch(() => null);
	if (info?.metadata.userId !== userId) return undefined;
	// Its time is up but E2B is still saving it: opening it now would start it again.
	return info.endAt.getTime() <= Date.now() ? "paused" : info.state;
}
