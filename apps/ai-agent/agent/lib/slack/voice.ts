import { spoken } from "../messenger/voice";
import { readFile } from "./files";
import type { SlackFile } from "./update";

// Slack records at up to 128 kbit/s: about 4 minutes.
const MAX_BYTES = 4 * 1024 * 1024;

export const isVoice = (f: SlackFile) => f.subtype === "slack_audio";

export async function heard(team: string, userId: string, clip: SlackFile) {
	const audio = await readFile(team, clip, MAX_BYTES);
	const format = clip.mimetype?.includes("webm") ? "webm" : "m4a";
	const seconds = clip.duration_ms && Math.ceil(clip.duration_ms / 1000);
	return spoken(userId, audio, format, seconds || undefined);
}
