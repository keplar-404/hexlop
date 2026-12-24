// E2B is imported lazily so normal chat turns never load the SDK.
import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { billComputer } from "./computer-billing";
import { boot, ComputerMoving } from "./computer-boot";
import { repairMove, wasCut } from "./computer-move";
import { computerRow, isMoving } from "./computer-state";
import { type Desktop, ensureStream, ensureXfce } from "./computer-stream";
import { IDLE_MS, prepayComputer } from "./credit-holds";
import { credits } from "./credits";
import type { Db } from "./db";
import { overLimit } from "./rate-limit";
import { userComputer } from "./schema";

export { IDLE_MS };
export const agentName = (sessionId: string) =>
	`a${createHash("sha256").update(sessionId).digest("hex").slice(0, 10)}`;

async function create(db: Db, userId: string) {
	// One boot per user at a time: a burst of first connects would each boot a computer before the
	// row's conflict kills the extras (E2B cost, and the account's concurrent-computer limit).
	// The others wait and re-read the row. The lock is a 30 s window in the shared counter.
	if (await overLimit(db, `computer-create:${userId}`, 1, 30_000)) {
		await new Promise((r) => setTimeout(r, 3_000));
		return null;
	}
	const size = (await credits(db, userId)).computerSize;
	const sbx = await boot(userId, size);
	const streamPassword = randomBytes(12).toString("base64url");
	const streamKey = randomBytes(32).toString("base64url");
	const [row] = await db
		.insert(userComputer)
		.values({
			userId,
			sandboxId: sbx.sandboxId,
			streamPassword,
			streamKey,
			size,
		})
		.onConflictDoNothing()
		.returning();
	// Lost the create race: use theirs, drop ours.
	if (!row) {
		await sbx.kill().catch(() => {});
		return null;
	}
	return { sbx, streamPassword, streamKey };
}

export async function userDesktop(db: Db, userId: string) {
	// Credits module: every connect keeps it on IDLE_MS, so pay that window first.
	await prepayComputer(db, userId, IDLE_MS);
	// The last run (an idle timeout included) is billed when the computer is next used.
	void billComputer(db, userId).catch((e) =>
		console.error("computer billing failed", e),
	);
	const { Sandbox, NotFoundError, GuestUnresponsiveError } = await Promise.all([
		import("@e2b/desktop"),
		import("e2b"),
	]).then(([d, e]) => ({
		Sandbox: d.Sandbox,
		NotFoundError: e.NotFoundError,
		GuestUnresponsiveError: e.GuestUnresponsiveError,
	}));
	// Up to ~30 s for a boot another request started (create() waits 3 s per try).
	for (let attempt = 0; attempt < 12; attempt++) {
		const row = await computerRow(db, userId);
		if (isMoving(row)) throw new ComputerMoving();
		if (row && wasCut(row)) {
			await repairMove(db, row);
			continue;
		}
		let got: {
			sbx: Desktop;
			streamPassword: string;
			streamKey: string;
		} | null = null;
		if (row && !row.streamKey) {
			const { Sandbox: Base } = await import("e2b");
			await Base.kill(row.sandboxId).catch(() => {});
			await db.delete(userComputer).where(eq(userComputer.userId, userId));
			continue;
		}
		if (row?.streamKey) {
			try {
				// A computer paused while hung can't resume memory: cold-boot from disk.
				const sbx = await Sandbox.connect(row.sandboxId, {
					timeoutMs: IDLE_MS,
				}).catch((error) => {
					if (!(error instanceof GuestUnresponsiveError)) throw error;
					return Sandbox.connect(row.sandboxId, {
						timeoutMs: IDLE_MS,
						onResume: "reboot",
					});
				});
				got = {
					sbx,
					streamPassword: row.streamPassword,
					streamKey: row.streamKey,
				};
			} catch (error) {
				if (!(error instanceof NotFoundError)) throw error;
				await db.delete(userComputer).where(eq(userComputer.userId, userId));
			}
		}
		got ??= await create(db, userId);
		if (!got) continue;
		await ensureStream(got.sbx, got.streamPassword, got.streamKey);
		const sbx = got.sbx;
		void import("./agent-users").then((m) => m.maybeSweep(db, userId, sbx));
		return got;
	}
	throw new Error("Could not start the computer.");
}

export async function agentDisplay(sbx: Desktop, sessionId: string) {
	const r = await sbx.commands
		.run(`hexlop-agent --peek ${agentName(sessionId)}`, { user: "root" })
		.catch(() => null);
	const n = Number(r?.stdout.trim());
	if (!r?.stdout.trim() || !Number.isInteger(n)) return null;
	const name = agentName(sessionId);
	await sbx.commands
		.run(`hexlop-agent ${name}`, { user: "root", timeoutMs: 90_000 })
		.catch(() => {});
	await ensureXfce(sbx, name, `:${n}`).catch(() => {});
	return n;
}

// Opens one screen of this computer: its VNC port, or its video's socket (websockify takes both).
export async function streamToken(streamKey: string, target: number | string) {
	const { SignJWT } = await import("jose");
	const host = typeof target === "string" ? "unix_socket" : "localhost";
	return new SignJWT({ host, port: target })
		.setProtectedHeader({ alg: "HS256" })
		.setExpirationTime("15m")
		.sign(Buffer.from(streamKey, "base64url"));
}
