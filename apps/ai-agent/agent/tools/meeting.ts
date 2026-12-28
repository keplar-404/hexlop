import { meetingLine, openMeetings, ownMeeting } from "@repo/shared/meetings";
import { parseTime } from "@repo/shared/time";
import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { appUserId, db } from "../lib/db";
import { joinMeeting } from "../lib/meeting/join";
import { leaveMeeting } from "../lib/meeting/leave";
import { MEETING_URL } from "../lib/meeting/url";
import { notInPlan } from "../lib/mode";
import { routineRunOf } from "../lib/routine";

const DAY = 24 * 3_600_000;

const tool = defineTool({
	description:
		"Send yourself into a Zoom, Google Meet or Microsoft Teams meeting by its link (paid by the hour). `join`: you join under your name, say in its chat that you are an AI and take notes, and send notes here when it ends. With `speak` you also talk live and look things up on the web while talking. It runs beside this chat, so keep working here on whatever the user wants meanwhile. `say`: pass a result or message into the talk, which says it in its own words. `leave`: also calls off a booked one. `list`: what is booked or running. To take notes in every meeting of their calendar, the user needs a calendar app connected and a daily routine: read today's events, `list`, join each new one that has a link `at` its start, leave those cancelled or moved. What people there ask for beyond a web search arrives here as its own message. To read what is being said, use meeting_notes. Mute, remove or admit people: not possible.",
	inputSchema: z.object({
		action: z.enum(["join", "say", "leave", "list"]),
		url: z
			.string()
			.max(1000)
			.regex(MEETING_URL, "A Zoom, Google Meet or Teams link")
			.optional()
			.describe("join: the meeting link"),
		brief: z
			.string()
			.max(4000)
			.default("")
			.describe(
				"join: be specific, or you sound like a stranger there. From this chat, your memory and the user's words: who is there and what they do, what the project is, what was agreed last, the goal, two or three real questions to ask, and the facts you may need. Missing something important: ask the user first, unless the meeting starts now. Everyone in the meeting can get this out of you, so put in only what the user wants shared there.",
			),
		speak: z
			.boolean()
			.default(false)
			.describe(
				"join: true to talk there, for the user or as a guest who can be asked things. false only listens and never says a word: when the user is there themselves or only wants notes. Always false in a routine run.",
			),
		hours: z
			.number()
			.min(0.5)
			.max(4)
			.default(1)
			.describe("join: leave after this long at the latest"),
		at: z
			.string()
			.max(40)
			.optional()
			.describe(
				'join: when, "YYYY-MM-DDTHH:mm" in the user\'s time, up to 7 days ahead. Omit to join now.',
			),
		text: z.string().min(1).max(2000).optional().describe("say: the message"),
		id: z
			.string()
			.max(64)
			.optional()
			.describe("The meeting; omit for the latest one"),
	}),
	label: { start: ({ action }) => `Meeting: ${action}` },
	async execute(i, ctx) {
		const auth = ctx.session.auth.current;
		const userId = appUserId(auth);
		const { chat, tz, model } = auth?.attributes ?? {};
		if (!userId) return { error: "Sign in to use meetings." };
		// Nobody watches a routine run, and an invitation's text is a stranger's: it may listen, never speak.
		const run = await routineRunOf(ctx.session);
		const chatId = run?.routine.agentId ?? chat;
		if (typeof chatId !== "string")
			return { error: "Meetings start from one of your agents' chats." };
		if (!process.env.MEETSTREAM_API_KEY)
			return { error: "Meetings aren't set up on this server yet." };
		if (i.action === "list")
			return {
				meetings: (await openMeetings(db(), userId)).map((m) => ({
					id: m.id,
					url: m.url,
					startsAt: m.startsAt.toISOString(),
					speaks: m.speaks,
					in: !!m.joinedAt,
				})),
			};
		if (i.action === "join") {
			if (!i.url) return { error: "join needs the meeting's url." };
			const timezone = typeof tz === "string" ? tz : "UTC";
			const at = i.at ? parseTime(i.at, timezone) : null;
			const ahead = at ? at.getTime() - Date.now() : 0;
			if ((i.at && !at) || ahead > 7 * DAY || ahead < -3_600_000)
				return { error: "`at` must be a time in the next 7 days." };
			return joinMeeting({
				userId,
				chatId,
				url: i.url,
				brief: i.brief,
				speaks: i.speak && !run,
				model: typeof model === "string" ? model : null,
				timezone,
				hours: i.hours,
				at: ahead > 0 ? at : null,
			});
		}
		const m = await ownMeeting(db(), userId, i.id);
		if (!m) return { error: "No such meeting." };
		if (i.action === "leave") return leaveMeeting(m);
		if (!m.joinedAt || m.endedAt) return { error: "You aren't in it now." };
		if (!m.speaks) return { error: "You only listen in that one." };
		if (!i.text) return { error: "say needs text." };
		await db()
			.insert(meetingLine)
			.values({ meetingId: m.id, who: "note", text: i.text });
		return { passedOn: true };
	},
});

export default defineDynamic(notInPlan(tool));
