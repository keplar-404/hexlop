import { isProgram, NO_PROGRAMS, programName } from "@repo/shared/file-guard";
import { ALLOWED_FILE_TYPES, cleanFileName, typeOf } from "@repo/shared/files";
import type { Link } from "@repo/shared/messengers";
import { findModel } from "@repo/shared/models";
import { putFile } from "@repo/shared/r2";
import { presignDownload } from "@repo/shared/r2-sign";
import { DAY_MS, overLimit } from "@repo/shared/rate-limit";
import {
	MAX_AUDIO_BYTES,
	secondsOf,
	speechToText,
	VOICE_SECONDS_PER_DAY,
} from "@repo/shared/speech";
import { uploadKey } from "@repo/shared/upload-age";
import {
	overUploads,
	UPLOADS_TOO_FAST,
	UPLOADS_USED_UP,
	uploadsTooFast,
} from "@repo/shared/uploads";
import type { MessageContent } from "eve/channels";
import { db } from "../db";
import { download } from "./api";
import type { Message } from "./update";

type Failed = { error: string };

// Telegram gives bots files up to 20 MB.
const MAX_BYTES = 20 * 1024 * 1024;
// eve sends the picture's link again on later calls, so it must last the session.
const LINK_SECONDS = 7 * 24 * 60 * 60;

// A voice note as text, at the same price and daily limit as voice typing on the website.
export async function spoken(
	userId: string,
	voice: NonNullable<Message["voice"]>,
): Promise<{ text: string } | Failed> {
	const audio = await download(voice.file_id, MAX_AUDIO_BYTES);
	if (!audio)
		return {
			error: "That voice note is too long. Keep it under about 4 minutes.",
		};
	const seconds = secondsOf(audio.byteLength);
	if (
		await overLimit(
			db(),
			`stt-day:${userId}`,
			VOICE_SECONDS_PER_DAY,
			DAY_MS,
			seconds,
		)
	)
		return { error: "Today's voice limit is used up. Type instead." };
	const text = await speechToText(db(), userId, audio, "ogg", "Voice note");
	if (text === null)
		return {
			error: "I can't listen to voice notes right now. Type it instead.",
		};
	return text
		? { text }
		: { error: "I couldn't hear anything in that. Try again or type it." };
}

// The message's file goes to the chat's storage, like an upload on the website; the model gets its id,
// and sees a picture directly.
export async function withFile(
	message: Message,
	text: string,
	link: Link,
	chatId: string,
): Promise<MessageContent | Failed> {
	const photo = message.photo?.at(-1);
	const file = photo ?? message.document ?? message.video ?? message.audio;
	if (!file) return text;
	const name =
		cleanFileName(file.file_name) ??
		(photo ? "photo.jpg" : message.video ? "video.mp4" : "audio.mp3");
	const type =
		file.mime_type && ALLOWED_FILE_TYPES.has(file.mime_type)
			? file.mime_type
			: typeOf(name);
	if (await uploadsTooFast(db(), link.userId))
		return { error: UPLOADS_TOO_FAST };
	const bytes = await download(file.file_id, MAX_BYTES);
	if (!bytes)
		return {
			error:
				"Telegram only lets me read files up to 20 MB. Upload bigger ones on the website.",
		};
	if (programName(name) || isProgram(bytes)) return { error: NO_PROGRAMS };
	if (await overUploads(db(), link.userId, bytes.byteLength))
		return { error: UPLOADS_USED_UP };
	const key = uploadKey(link.userId, chatId, name);
	await putFile(key, bytes, type);
	const note = `${text || "Here is a file."}\n\n(Attached ${name}, file id \`${key}\`.)`;
	if (!type.startsWith("image/") || findModel(link.model).vision === false)
		return note;
	return [
		{ type: "text", text: note },
		{
			type: "file",
			data: await presignDownload(key, name, LINK_SECONDS),
			mediaType: type,
			filename: name,
		},
	];
}
