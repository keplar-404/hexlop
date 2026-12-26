import { settle } from "@repo/shared/credit-holds";
import { mediaCredits } from "@repo/shared/credit-prices";
import { type Meeting, meeting } from "@repo/shared/meetings";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "../db";
import { USD_PER_HOUR } from "./api";

export const holdOf = (id: string) => `meeting:${id}`;
// Waiting for somebody to let it in, on top of the meeting itself.
export const WAIT_S = 600;

// MeetStream bills from the start, the wait included, and the bot is gone by `until` plus the wait.
export function paidHours(
	{ startsAt, until }: Pick<Meeting, "startsAt" | "until">,
	end = new Date(),
) {
	const last = Math.min(end.getTime(), until.getTime() + WAIT_S * 1000);
	return Math.max(0, last - startsAt.getTime()) / 3_600_000;
}

// Pays for the bot's time (once: the key is the meeting's) and frees the rest of the hold.
// True for the one call that closed the meeting. Paid first: a crash in between is finished by the next try.
export async function endMeeting(m: Meeting, free = false) {
	const hours = free ? 0 : paidHours(m);
	const owner = holdOf(m.id);
	await settle(
		db(),
		m.userId,
		owner,
		owner,
		mediaCredits(hours * USD_PER_HOUR),
		"media",
		`Meeting · ${Math.ceil(hours * 60)} min`,
	);
	const closed = await db()
		.update(meeting)
		.set({ endedAt: new Date() })
		.where(and(eq(meeting.id, m.id), isNull(meeting.endedAt)))
		.returning({ id: meeting.id });
	return closed.length > 0;
}
