import type { Link } from "@repo/shared/messengers";
import type { Sender } from "../send-to-chat";
import { attributesOf, type Where } from "./outlet";

// A private message: the agent's own chat, the same one the website shows.
export const senderOf = (link: Link, chatId: string, where: Where): Sender => ({
	userId: link.userId,
	chatId,
	mode: link.mode,
	model: link.model,
	picks: link.picks,
	timezone: link.timezone,
	from: { slackDm: link.externalId, ...attributesOf(where) },
	note: "The user writes to you in a private Slack message. Keep replies short. They can't see the computer from there; files you share or make are sent to them there.",
});
