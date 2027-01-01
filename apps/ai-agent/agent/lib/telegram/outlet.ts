import type { Link } from "@repo/shared/messengers";
import { readStored } from "@repo/shared/stored-file";
import type { Outlet } from "../messenger/outlet";
import { sendText, telegram } from "./api";

const MB = 1024 * 1024;

export const telegramOutlet = ({ externalId: chat_id }: Link): Outlet => ({
	say: (text, buttons) => sendText(chat_id, text, buttons),
	async file(file, page) {
		// Bots can send files up to 50 MB.
		if (file.size > 50 * MB)
			return sendText(
				chat_id,
				`**${file.name}** is too big for Telegram (over 50 MB). It is in the chat on the website.`,
				page ? [[{ text: "Open the chat", url: page }]] : undefined,
			);
		const [method, field] =
			/^image\/(jpeg|png|webp)$/.test(file.type) && file.size < 10 * MB
				? ["sendPhoto", "photo"]
				: file.type === "video/mp4"
					? ["sendVideo", "video"]
					: ["sendDocument", "document"];
		const send = async (how: string, as: string, blob: Blob) => {
			const form = new FormData();
			form.set("chat_id", chat_id);
			form.set(as, blob, file.name);
			await telegram(how, form);
		};
		const blob = new Blob([(await readStored(file.key)).bytes], {
			type: file.type,
		});
		// A picture with an odd shape is refused as a photo; as a document it always goes.
		await send(method, field, blob).catch((e) => {
			if (method === "sendDocument") throw e;
			return send("sendDocument", "document", blob);
		});
	},
	busy: () => telegram("sendChatAction", { chat_id, action: "typing" }),
	// Telegram's "typing" ends by itself.
	idle: async () => {},
	typed: (command) => `/${command}`,
});
