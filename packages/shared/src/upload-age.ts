import { chatPrefix } from "./files";

// What a user attached is deleted after about 4 months. What an agent made stays.
export const UPLOAD_DAYS = 120;

// A user's upload carries its day in the key, so its age and origin are known without a table.
export const uploadKey = (
	userId: string,
	chatId: string,
	name: string,
	at = new Date(),
) =>
	`${chatPrefix(userId, chatId)}up-${at.toISOString().slice(0, 10)}-${crypto.randomUUID()}/${encodeURIComponent(name)}`;

const UPLOAD =
	/^u\/[^/]+\/c\/[^/]+\/up-(\d{4}-\d{2}-\d{2})-[0-9a-f-]{36}\/[^/]+$/;

// False for anything that isn't surely an old upload: agent files, skills, keys from before the mark.
export function uploadExpired(key: string, now = Date.now()) {
	const day = UPLOAD.exec(key)?.[1];
	return !!day && now - Date.parse(day) > UPLOAD_DAYS * 86_400_000;
}
