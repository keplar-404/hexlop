// Settings > Resource monitor: live use, and the computer's size (CPU and memory).
import { zValidator } from "@hono/zod-validator";
import { claimMove } from "@repo/shared/computer-move";
import { resizeComputer } from "@repo/shared/computer-resize";
import { canUse, SIZE_IDS } from "@repo/shared/computer-sizes";
import { computerRow, powerOf } from "@repo/shared/computer-state";
import { computerUsage, moveBlocked } from "@repo/shared/computer-usage";
import { IDLE_MS, prepayComputer } from "@repo/shared/credit-holds";
import { credits, userCredit } from "@repo/shared/credits";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, requireUser } from "./auth";
import { type Facts, openNote, readFacts, sealNote } from "./computer-note";
import { db } from "./db";
import { quota } from "./redis";

const powerNow = (f: Facts, userId: string) =>
	f.sandboxId && !f.moving ? powerOf(f.sandboxId, userId) : undefined;

export const computerSize = new Hono<Env>()
	.use(requireUser)
	// Read every 5 s while the monitor is open. Never wakes the computer.
	.get(
		"/usage",
		zValidator("header", z.object({ "x-note": z.string().optional() })),
		async (c) => {
			const userId = c.get("user").id;
			let facts = openNote(userId, c.req.valid("header")["x-note"]);
			let note: string | undefined; // sent only when it's new
			let power = facts && (await powerNow(facts, userId));
			// A paused computer spends nothing, so its facts stay good for an hour. On, gone or not
			// made yet: a minute. Changing size: always read.
			const goodFor = facts?.moving
				? 0
				: power === "paused"
					? 3600_000
					: 60_000;
			if (!facts || Date.now() - facts.at > goodFor) {
				const old = facts?.sandboxId;
				facts = await readFacts(userId);
				note = sealNote(userId, facts);
				if (!power || facts.moving || facts.sandboxId !== old)
					power = await powerNow(facts, userId);
			}
			const { moving, sandboxId } = facts;
			const base = { ...facts.base, note };
			if (moving)
				return c.json({ ...base, state: "moving" as const, use: null }, 200);
			if (!sandboxId || power !== "running")
				return c.json({ ...base, state: "off" as const, use: null }, 200);
			const use = await computerUsage(db, userId, sandboxId);
			return c.json({ ...base, state: "on" as const, use }, 200);
		},
	)
	// Answers at once and copies in the background; /usage says "moving" until it's done.
	.post(
		"/size",
		zValidator("json", z.object({ size: z.enum(SIZE_IDS) })),
		async (c) => {
			const userId = c.get("user").id;
			const { size } = c.req.valid("json");
			const [row, me] = await Promise.all([
				computerRow(db, userId),
				credits(db, userId),
			]);
			if (!canUse(me.plan, size))
				return c.json({ error: "Your plan doesn't include this size." }, 403);
			if (!row) {
				await db
					.update(userCredit)
					.set({ computerSize: size })
					.where(eq(userCredit.userId, userId));
				return c.json({ ok: true }, 200);
			}
			if (row.size === size) return c.json({ ok: true }, 200);
			if ((await powerOf(row.sandboxId, userId)) !== "paused") {
				const no = moveBlocked(await computerUsage(db, userId, row.sandboxId));
				if (no) return c.json({ error: no.error }, no.status);
			}
			if (await quota(`computer-size:${userId}`, 5, 60 * 60_000))
				return c.json({ error: "Too many changes. Try again later." }, 429);
			await prepayComputer(db, userId, IDLE_MS);
			const mine = await claimMove(db, userId);
			if (!mine) return c.json({ error: "It is already changing size." }, 409);
			void resizeComputer(db, mine, size).catch((e) =>
				console.error("computer size change failed", e),
			);
			return c.json({ ok: true }, 200);
		},
	);
