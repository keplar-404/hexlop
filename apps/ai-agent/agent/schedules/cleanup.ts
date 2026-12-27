import { deleteOldSteps } from "@repo/shared/chat-steps";
import { deleteOldUploads } from "@repo/shared/upload-cleanup";
import { defineSchedule } from "eve/schedules";
import { db } from "../lib/db";
import { sweepMeetings } from "../lib/meeting/sweep";

// Once a day: steps older than 14 days leave the saved chats (packages/shared/src/chat-steps.ts), and
// meetings are closed and old notes deleted (lib/meeting/sweep.ts). Users' uploads go after 4 months
// (packages/shared/src/upload-age.ts).
export default defineSchedule({
	cron: "0 20 * * *",
	timezone: "UTC",
	async run() {
		// 200 sessions a round, 20,000 a day at most; the rest wait for tomorrow.
		for (let i = 0; i < 100 && (await deleteOldSteps(db())) > 0; i++);
		await sweepMeetings();
		await deleteOldUploads();
	},
});
