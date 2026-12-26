import { z } from "zod";

const file = z.object({
	file_id: z.string(),
	file_size: z.number().optional(),
	file_name: z.string().optional(),
	mime_type: z.string().optional(),
});
const from = z.object({
	id: z.number(),
	is_bot: z.boolean().optional(),
	first_name: z.string(),
	last_name: z.string().optional(),
	username: z.string().optional(),
});
const message = z.object({
	message_id: z.number(),
	from: from.optional(),
	chat: z.object({ id: z.number(), type: z.string() }),
	text: z.string().optional(),
	caption: z.string().optional(),
	photo: z.array(file).optional(),
	document: file.optional(),
	video: file.optional(),
	audio: file.optional(),
	voice: file.optional(),
});
export type Message = z.infer<typeof message>;

// Only the parts of Telegram's update used here; anything else is ignored.
export const update = z.object({
	update_id: z.number(),
	message: message.optional(),
	callback_query: z
		.object({
			id: z.string(),
			from,
			data: z.string().max(64).optional(),
			message: message
				.pick({ message_id: true, chat: true, text: true })
				.optional(),
		})
		.optional(),
});
export type Press = NonNullable<z.infer<typeof update>["callback_query"]>;

export const nameOf = (u: z.infer<typeof from>) =>
	u.username
		? `@${u.username}`
		: [u.first_name, u.last_name].filter(Boolean).join(" ").slice(0, 100);
