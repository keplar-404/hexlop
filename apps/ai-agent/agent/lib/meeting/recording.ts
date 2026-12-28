import type { Meeting } from "@repo/shared/meetings";
import { botPath, meetstream } from "./api";

// The notes are asked for the moment a meeting ends, some seconds before its recording is ready
// (7 s after a 3 minute call), so a meeting that just ended is waited for.
const WAIT_MS = 60_000;

// The recording's address, which works for an hour. The service may be down: what was said is ours.
export async function recordingOf({
	botId,
	endedAt,
}: Pick<Meeting, "botId" | "endedAt">) {
	if (!botId || !endedAt) return undefined;
	for (;;) {
		const got = await meetstream<{ audio_url?: string }>(
			botPath(botId, "get_audio"),
		).catch(() => null);
		if (got?.audio_url || Date.now() - endedAt.getTime() > WAIT_MS)
			return got?.audio_url;
		await new Promise((r) => setTimeout(r, 3000));
	}
}
