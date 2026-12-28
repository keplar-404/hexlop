import type { Link } from "@repo/shared/messengers";
import { act } from "../messenger/act";
import type { Ops } from "../send-to-chat";
import { telegram } from "./api";
import { senderOf } from "./sender";
import type { Press } from "./update";

export async function press(link: Link, p: Press, ops: Ops) {
	// Stops the button's spinner; a failure here changes nothing.
	const ack = telegram("answerCallbackQuery", {
		callback_query_id: p.id,
	}).catch(() => {});
	const said = await act(link, p.data ?? "", ops, (chatId) =>
		senderOf(link, chatId),
	);
	if (!p.message) return ack;
	const message = {
		chat_id: link.externalId,
		message_id: p.message.message_id,
	};
	if (said && typeof said === "object")
		return telegram("editMessageText", {
			...message,
			text: said.text,
			reply_markup: { inline_keyboard: said.buttons },
		}).catch((e: Error) => {
			// A double press asks for the screen that is already there.
			if (!e.message.includes("message is not modified")) throw e;
		});
	// The buttons go, so the same thing can't be pressed twice.
	await telegram("editMessageText", {
		...message,
		text: `${p.message.text ?? ""}\n\n${said ? `✓ ${said}` : "This was already handled or has expired."}`
			.trim()
			.slice(0, 4096),
	});
}
