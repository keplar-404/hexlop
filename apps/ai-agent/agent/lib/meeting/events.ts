import { z } from "zod";

const parse = <T>(schema: z.ZodType<T>, body: string) => {
	try {
		return schema.safeParse(JSON.parse(body)).data ?? null;
	} catch {
		return null;
	}
};

const Control = z.object({ command: z.string(), count: z.number().optional() });

// The control socket: let in (it can come again after a dropped line), or people came or went.
export function fromControl(body: string) {
	const e = parse(Control, body);
	return (
		e && {
			ready: e.command === "meeting_ready",
			people: e.command === "participant_update" ? e.count : undefined,
		}
	);
}

// ponytail: MeetStream doesn't document where a chat message's text is, so its likely places are
// tried; check it in the first real meeting.
const Chat = z.object({
	event: z.literal("participant_events.chat_message"),
	data: z.object({
		data: z.object({
			participant: z.object({ name: z.string().nullish() }).nullish(),
			data: z.object({ text: z.string().nullish() }).nullish(),
			text: z.string().nullish(),
			message: z.string().nullish(),
		}),
	}),
});

export function chatOf(body: string) {
	const d = parse(Chat, body)?.data.data;
	const text = d?.data?.text ?? d?.text ?? d?.message;
	return d && text
		? { from: d.participant?.name ?? "Someone", text: text.slice(0, 2000) }
		: null;
}

const Status = z.object({
	event: z.string(),
	bot_event: z.string().optional(),
	bot_status: z.string().optional(),
	message: z.string().optional(),
	failure_reason: z.string().optional(),
});
const FAILED = ["bot.failed", "bot.denied", "bot.notallowed"];

// The end of a bot, or null. "bot.done" comes minutes later, again and again until it is answered:
// it only matters when the first word of the end got lost.
export function endOf(body: string) {
	const e = parse(Status, body);
	const name = e?.bot_event ?? e?.event;
	if (!e || !name) return null;
	const late = name === "bot.done";
	if (e.event !== "bot.stopped" && !late) return null;
	const failed =
		FAILED.includes(name) ||
		(late && !/^(done|stopped)$/i.test(e.bot_status ?? "done"));
	return {
		failed: failed ? (e.failure_reason ?? e.message ?? name) : null,
		// It couldn't start. Refused or left waiting outside, its time still costs.
		free: name === "bot.failed",
	};
}
