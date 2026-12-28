import type { Link } from "@repo/shared/messengers";
import { type Kept, keepUpload, MAX_SENT_BYTES } from "../keep-upload";
import { download } from "./api";
import type { Message } from "./update";

// The message's file, kept in the chat's storage.
export async function sentFile(
	message: Message,
	link: Link,
	chatId: string,
): Promise<Kept | { error: string } | null> {
	const photo = message.photo?.at(-1);
	const file = photo ?? message.document ?? message.video ?? message.audio;
	if (!file) return null;
	const name =
		file.file_name ??
		(photo ? "photo.jpg" : message.video ? "video.mp4" : "audio.mp3");
	return keepUpload(
		{ userId: link.userId, chatId },
		{ name, type: file.mime_type },
		() => download(file.file_id, MAX_SENT_BYTES),
	);
}
