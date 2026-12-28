import type { Link } from "@repo/shared/messengers";
import type { Sender } from "../send-to-chat";

export const senderOf = (link: Link, chatId: string): Sender => ({
	userId: link.userId,
	chatId,
	mode: link.mode,
	model: link.model,
	picks: link.picks,
	timezone: link.timezone,
	from: { telegram: link.externalId },
	note: "The user writes from Telegram on their phone. Keep replies short. They can't see the computer from there; files you share or make are sent to them there.",
});
