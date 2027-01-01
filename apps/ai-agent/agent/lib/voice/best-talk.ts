import { NO_CREDITS } from "../media";
import { liveReady } from "./live-socket";
import { liveTalk } from "./live-talk";
import { openingOf } from "./prompt";
import { talk } from "./talk";
import { OTHERS, type Talk } from "./talk-types";

// A live line ends by itself after 30 minutes. One that held this long is opened again.
const HELD_MS = 60_000;
// Their last words may still wait for an answer.
const BACK =
	"The line broke for a moment. If their last words have no answer yet, answer them now; else say in a few words that you're back.";

// One call, by the live voice as long as it works and one person is there, else by the other one.
export function newBestTalk(
	failed: (e: unknown) => void,
	voices = { ready: liveReady, live: liveTalk, other: talk },
) {
	let live = voices.ready();
	return async function best(
		t: Talk,
	): Promise<{ ended: string; task?: string }> {
		if (!live || t.meeting?.alone() === false) return voices.other(t);
		const from = Date.now();
		try {
			const r = await voices.live(t);
			if (r.ended !== OTHERS) return r;
			return voices.other({ ...t, note: undefined });
		} catch (e) {
			if (t.signal?.aborted || String(e).includes(NO_CREDITS)) throw e;
			failed(e);
			live = Date.now() - from > HELD_MS;
			const talked = t.lines.some((l) => l.who !== "note");
			return best({ ...t, note: talked ? BACK : openingOf(t) });
		}
	};
}
