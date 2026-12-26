import { deleteOldMeetings, meeting } from "@repo/shared/meetings";
import { and, isNull, lt, sql } from "drizzle-orm";
import { db } from "../db";
import { endMeeting } from "./bill";

// Once a day: closes and pays for meetings whose end never reached us, and deletes old notes.
export async function sweepMeetings() {
	const open = await db()
		.select()
		.from(meeting)
		.where(
			and(
				isNull(meeting.endedAt),
				// The bot leaves by then on its own (join.ts), so nothing is running any more.
				lt(meeting.until, sql`now() - interval '1 hour'`),
			),
		);
	for (const m of open)
		try {
			await endMeeting(m, !m.botId);
		} catch (e) {
			// The rest still get their turn; this one is tried again tomorrow.
			console.error("meeting not closed", m.id, e);
		}
	await deleteOldMeetings(db());
}
