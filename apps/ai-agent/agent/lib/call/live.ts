import type { Ops } from "../send-to-chat";
import { liveReady } from "../voice/live-socket";
import { liveTalk } from "../voice/live-talk";
import { evenPieces, wholeSamples } from "../voice/pieces";
import type { Line } from "../voice/prompt";
import { talk } from "../voice/talk";
import { talkOn } from "../voice/talk-on";
import type { Ears } from "../voice/talk-types";
import { briefOf } from "./brief";
import type { Caller } from "./hello";
import { doWork, saveCall } from "./to-chat";

const MAX_MS = 60 * 60_000;
// Shown on the website when the talk ended by itself (talk.ts); a goodbye needs no words.
const WHY: Record<string, string> = {
	"nobody spoke for a minute": "Nobody spoke for a minute.",
	"time is up": "A call can last an hour at most.",
};

export type Peer = {
	sound: (pcm: Buffer) => void;
	tell: (event: object) => void;
};

// One user's call with their agent. The browser sends its microphone and plays what comes back.
export function newCall(ops: Ops, c: Caller, peer: Peer) {
	const stop = new AbortController();
	const lines: Line[] = [];
	const started = Date.now();
	let working = 0;
	// The live line; once it fails, this call goes on with the voice of the meetings.
	let live = liveReady();
	let ended = "";
	let ears: Ears | undefined;
	const failed = (what: string) => (e: unknown) =>
		console.error(`call in ${c.chatId}: ${what}`, e);
	const samples = wholeSamples();
	const pieces = evenPieces((pcm) => ears?.hear(pcm));

	const handOver = (task: string) => {
		working++;
		void doWork(ops, c, task, lines, stop.signal)
			.catch((e) => {
				if (!stop.signal.aborted) failed("work not done")(e);
				return `This work could not be started: "${task}". Say so.`;
			})
			.then((news) => {
				working--;
				if (!stop.signal.aborted) ears?.tell(news);
			});
		return "The work was started and isn't done yet: a note comes when it is. Say briefly that you're on it, and go on.";
	};
	const show = async ({ who, text }: Line) => {
		if (who === "note") return;
		// Their words take a moment to be written down; the answer is on its way already.
		if (who === "them") peer.tell({ type: "thinking" });
		const at = lines.length;
		peer.tell({ type: "line", at, who, text: await text });
	};

	async function run() {
		const brief = await briefOf(c);
		const once = async () => {
			const r = await (live ? liveTalk : talk)({
				userId: c.userId,
				brief,
				timezone: c.timezone,
				lines,
				owner: true,
				until: started + MAX_MS,
				signal: stop.signal,
				async open(e) {
					ears = e;
					peer.tell({ type: "ready", name: c.name });
					return {
						speaking: samples.speaking,
						say: (piece) => peer.sound(samples.add(piece)),
						hush() {
							samples.clear();
							peer.tell({ type: "hush" });
						},
						close() {},
					};
				},
				handOver,
				waiting: () => working > 0,
				onLine: (line) => void show(line),
			});
			ended = r.ended;
		};
		return talkOn(once, stop.signal, (e) => {
			failed(live ? "live voice broke" : "talk broke")(e);
			live = false;
		});
	}
	const over = run()
		.catch((e) => {
			failed("not started")(e);
			return "The call could not be started. Try again.";
		})
		.then((error) => {
			pieces.close();
			stop.abort();
			peer.tell({ type: "end", why: error ?? WHY[ended] });
			return saveCall(ops, c, lines, Date.now() - started);
		})
		.catch(failed("transcript not saved"));
	return { hear: pieces.add, stop: () => stop.abort(), over };
}
