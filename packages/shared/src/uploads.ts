import type { Db } from "./db";
import { DAY_MS, overLimit } from "./rate-limit";

const MB_PER_DAY = 2048;
const FILES_PER_DAY = 2000;

export const UPLOADS_USED_UP =
	"Today's upload allowance (2 GB or 2,000 files) is used up. Try again tomorrow.";

const AT_ONCE = 20;
export const UPLOADS_TOO_FAST = `You can upload ${AT_ONCE} files at a time. Wait a minute, then send more.`;

// What a person sends, from the website or Telegram: 20 files a minute.
export const uploadsTooFast = (db: Db, userId: string) =>
	overLimit(db, `upload-now:${userId}`, AT_ONCE, 60_000);

// Every way into the storage counts here: the website, Telegram and the agents. One account can't fill
// the bucket. Counted in MB: the counter is a 32-bit integer.
export async function overUploads(
	db: Db,
	userId: string,
	bytes: number,
	files = 1,
) {
	const over = await Promise.all([
		overLimit(
			db,
			`upload-mb:${userId}`,
			MB_PER_DAY,
			DAY_MS,
			Math.ceil(bytes / 1024 ** 2),
		),
		overLimit(db, `upload-files:${userId}`, FILES_PER_DAY, DAY_MS, files),
	]);
	return over.includes(true);
}
