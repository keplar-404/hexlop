import { z } from "zod";
import { OURS } from "./blocks";

const file = z.object({
	name: z.string().optional(),
	mimetype: z.string().optional(),
	size: z.number().optional(),
	url_private: z.string().optional(),
	// "slack_audio": recorded in Slack itself.
	subtype: z.string().optional(),
	duration_ms: z.number().optional(),
});
export type SlackFile = z.infer<typeof file>;

const direct = z.object({
	type: z.literal("event_callback"),
	event_id: z.string(),
	team_id: z.string(),
	event: z.object({
		type: z.literal("message"),
		channel_type: z.literal("im"),
		channel: z.string(),
		user: z.string(),
		// Edits, deletions and what bots write have other ones.
		subtype: z.literal("file_share").optional(),
		bot_id: z.undefined().optional(),
		text: z.string().default(""),
		ts: z.string(),
		thread_ts: z.string().optional(),
		files: z.array(file).default([]),
	}),
});
export type Direct = z.infer<typeof direct>;

const pressed = z.object({
	type: z.literal("block_actions"),
	team: z.object({ id: z.string() }),
	user: z.object({ id: z.string() }),
	channel: z.object({ id: z.string() }),
	response_url: z.string(),
	message: z.object({
		thread_ts: z.string().optional(),
		blocks: z.array(z.looseObject({ type: z.string() })).default([]),
	}),
	actions: z.tuple([
		z.object({
			action_id: z.string().startsWith(OURS),
			value: z.string().max(200).optional(),
		}),
	]),
});
export type Pressed = z.infer<typeof pressed>;

const slash = z.object({
	command: z.string(),
	team_id: z.string(),
	user_id: z.string(),
	channel_id: z.string(),
	text: z.string().default(""),
});
export type Slash = z.infer<typeof slash>;

const json = (text: string | null): unknown => {
	try {
		return JSON.parse(text ?? "null");
	} catch {
		return null;
	}
};

// What Slack sent, when it is ours to answer: a private message, one of our buttons or /hexlop.
// Null: something in a channel, or one of eve's own buttons.
export function read(body: string, type: string | null) {
	if (type?.startsWith("application/json"))
		return direct.safeParse(json(body)).data ?? null;
	const form = new URLSearchParams(body);
	return form.has("payload")
		? (pressed.safeParse(json(form.get("payload"))).data ?? null)
		: (slash.safeParse(Object.fromEntries(form)).data ?? null);
}

// Any private message, ours to answer or not: eve must never get one (it would open a second talk).
export const isPrivate = (body: string) =>
	(json(body) as { event?: { channel_type?: unknown } } | null)?.event
		?.channel_type === "im";
