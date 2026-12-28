import { reserve } from "@repo/shared/credit-holds";
import { mediaCredits } from "@repo/shared/credit-prices";
import { type Meeting, meeting, openMeetings } from "@repo/shared/meetings";
import { ownChat } from "@repo/shared/own-chat";
import { chat } from "@repo/shared/schema";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { NO_CREDITS } from "../media";
import { site } from "../site";
import { keyOf, meetstream, USD_PER_HOUR } from "./api";
import { endMeeting, holdOf, WAIT_S } from "./bill";

// Booked ones count too: a calendar day has several. Each holds its credits, so money ends it sooner.
const MAX_OPEN = 10;
const HOUR = 3_600_000;

export type Plan = Pick<
	Meeting,
	"userId" | "url" | "brief" | "speaks" | "model" | "timezone"
> & { chatId: string; hours: number; at: Date | null };

// Some services refuse a name with other characters.
const botName = (title: string) =>
	title
		.replace(/[^\p{L}\p{N} '._@-]/gu, "")
		.trim()
		.slice(0, 60) || "AI assistant";

export async function joinMeeting({ hours, at, ...m }: Plan) {
	const base = process.env.MEETING_BASE_URL || site("/");
	if (!base) return { error: "Meetings need the site's public https address." };
	const [agent] = await db()
		.select({ name: chat.title })
		.from(chat)
		.where(ownChat(m.chatId, m.userId));
	if (!agent) return { error: "This chat isn't saved yet. Try again shortly." };
	const name = botName(agent.name);
	const open = await openMeetings(db(), m.userId);
	const same = open.find((o) => o.url === m.url);
	if (same)
		return {
			error: `An agent is already going there, from ${same.startsAt.toISOString()} (id ${same.id}). To change that, leave it first.`,
		};
	if (open.length >= MAX_OPEN)
		return {
			error: `${MAX_OPEN} meetings are booked or running. Leave one first.`,
		};
	const startsAt = at ?? new Date();
	const until = new Date(startsAt.getTime() + hours * HOUR);
	const [row] = await db()
		.insert(meeting)
		.values({ ...m, name, id: crypto.randomUUID(), startsAt, until })
		.onConflictDoNothing()
		.returning();
	if (!row) return { error: "An agent is already in that meeting." };
	try {
		const need = mediaCredits(hours * USD_PER_HOUR);
		// Outlives the meeting by 2 days: the daily sweep pays for one whose end never reached us.
		const ttl = until.getTime() - Date.now() + 48 * HOUR;
		const owner = holdOf(row.id);
		const got = await reserve(db(), m.userId, owner, owner, need, ttl);
		if (got < need) {
			await endMeeting(row, true);
			return { error: `${NO_CREDITS} ${hours} h needs ${need} credits.` };
		}
		const ours = new URL(`/eve/v1/meeting/${keyOf(row.id)}/`, base).href;
		const socket = ours.replace(/^http/, "ws");
		const { bot_id } = await meetstream<{ bot_id: string }>("create_bot", {
			once: row.id,
			body: {
				meeting_link: m.url,
				bot_name: name,
				bot_message: `Hi, I'm ${name}, an AI assistant. I'm recording and taking notes for the person who invited me. ${m.speaks ? "Talk to me or write here. Ask me to leave and I will." : "I only listen and won't speak. The host can remove me at any time."}`,
				video_required: false,
				live_audio_required: { websocket_url: `${socket}audio` },
				socket_connection_url: { websocket_url: `${socket}control` },
				callback_url: `${ours}event`,
				recording_config: {
					// Free for 7 days there, then deleted.
					retention: { type: "timed", hours: 7 * 24 },
					realtime_endpoints: [
						{
							type: "webhook",
							url: `${ours}event`,
							events: ["participant_events.chat_message"],
						},
					],
				},
				automatic_leave: {
					waiting_room_timeout: WAIT_S,
					no_one_joined_timeout: WAIT_S,
					everyone_left_timeout: 60,
					in_call_recording_timeout: Math.round(hours * 3600),
				},
				...(at ? { join_at: at.toISOString() } : {}),
			},
		});
		await db()
			.update(meeting)
			.set({ botId: bot_id })
			.where(eq(meeting.id, row.id));
		return {
			id: row.id,
			state: at
				? `It will join at ${at.toISOString()}.`
				: "Asked to join. Someone there may have to let it in (10 minutes at most). On Zoom the host must have started the meeting, and must also press Allow Recording, or it hears nothing: tell the user.",
			leavesAt: until.toISOString(),
			next: m.speaks
				? "The talk runs by itself. Go on with any other work here; `say` passes a result into the call."
				: "It only listens. The notes come here when the meeting ends.",
		};
	} catch (e) {
		await endMeeting(row, true);
		console.error("meeting not joined", row.id, e);
		return {
			error: "The meeting service refused the link. Check it and retry.",
		};
	}
}
