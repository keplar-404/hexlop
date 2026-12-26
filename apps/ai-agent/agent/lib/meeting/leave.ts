import type { Meeting } from "@repo/shared/meetings";
import { botPath, meetstream } from "./api";
import { endMeeting } from "./bill";

// The bot goes; MeetStream then reports the end, which pays and writes the notes (channels/meetings.ts).
export async function leaveMeeting(m: Meeting) {
	if (m.endedAt) return { note: "That meeting has already ended." };
	if (m.botId) await meetstream(botPath(m.botId, "remove_bot"));
	// A bot that never got in has no end to report.
	if (!m.joinedAt) await endMeeting(m, !m.botId);
	return { left: true };
}
