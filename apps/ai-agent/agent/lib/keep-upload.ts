import { isProgram, NO_PROGRAMS, programName } from "@repo/shared/file-guard";
import { ALLOWED_FILE_TYPES, cleanFileName, typeOf } from "@repo/shared/files";
import { putFile } from "@repo/shared/r2";
import { uploadKey } from "@repo/shared/upload-age";
import {
	overUploads,
	UPLOADS_TOO_FAST,
	UPLOADS_USED_UP,
	uploadsTooFast,
} from "@repo/shared/uploads";
import { db } from "./db";

// The most Telegram gives a bot; Slack gets the same.
export const MAX_SENT_BYTES = 20 * 1024 * 1024;

export type Kept = { key: string; name: string; type: string; note: string };

// A file sent through a messenger goes to the chat's storage, like an upload on the website, with the same
// checks and limits. The model gets its id. `read` gives null when the file is too big.
export async function keepUpload(
	owner: { userId: string; chatId: string },
	file: { name: string; type?: string },
	read: () => Promise<Uint8Array | null>,
): Promise<Kept | { error: string }> {
	const name = cleanFileName(file.name) ?? "file";
	const type =
		file.type && ALLOWED_FILE_TYPES.has(file.type) ? file.type : typeOf(name);
	if (await uploadsTooFast(db(), owner.userId))
		return { error: UPLOADS_TOO_FAST };
	const bytes = await read();
	if (!bytes)
		return {
			error:
				"I can only take files up to 20 MB here. Upload bigger ones on the website.",
		};
	if (programName(name) || isProgram(bytes)) return { error: NO_PROGRAMS };
	if (await overUploads(db(), owner.userId, bytes.byteLength))
		return { error: UPLOADS_USED_UP };
	const key = uploadKey(owner.userId, owner.chatId, name);
	await putFile(key, bytes, type);
	return {
		key,
		name,
		type,
		note: `(Attached ${name}, file id \`${key}\`.)`,
	};
}
