import { newEars, wav } from "./ears";
import { newInbox } from "./inbox";
import type { VoiceLine } from "./line";
import { lookUp } from "./look-up";
import {
	GREET,
	type Line,
	messagesOf,
	promisesToCheck,
	saysGoodbye,
} from "./prompt";
import { answer } from "./reply";
import { words } from "./words";

const SILENCE_MS = 60_000;
const GOODBYE = "they said goodbye";

export type Ears = {
	hear: (pcm: Buffer) => void;
	// News for the talk from outside it, e.g. a finished job.
	tell: (text: string) => void;
};
type Talk = {
	userId: string;
	brief: string;
	// The call so far; what is said now is added to it.
	lines: Line[];
	note?: string;
	until: number;
	signal?: AbortSignal;
	open: (ears: Ears) => Promise<VoiceLine>;
	// Starts the work beside the talk and says how it went. Without it the talk ends and returns the task.
	handOver?: (task: string) => string;
	// A meeting: silence doesn't end it, and not all that is said there is for the agent.
	meeting?: {
		speaker: () => string;
		forMe: (text: Promise<string>) => Promise<boolean>;
	};
	onLine?: (line: Line) => void;
};

// Talks until the call is over, work is handed over, nobody speaks for a minute, or time is up.
export async function talk(t: Talk) {
	const { userId, brief, lines, meeting } = t;
	const inbox = newInbox();
	let cut: AbortController | undefined;
	const add = (who: Line["who"], text: Line["text"]) => {
		lines.push({ who, text });
		t.onLine?.({ who, text });
	};
	const tell = (text: string) => {
		add("note", text);
		inbox.news();
	};
	const ears = newEars();
	let line: VoiceLine | undefined;
	const hear = (pcm: Buffer) => {
		const { talking, said } = ears(pcm);
		// Somebody talks over the agent: it stops, as a person would.
		if (talking && (cut || line?.speaking())) {
			if (!cut)
				add("note", "They spoke over you: they may not have heard it all.");
			cut?.abort();
			cut = undefined;
			void line?.hush();
		}
		if (said) inbox.hear(said);
	};
	let ended = "time is up";
	let task: string | undefined;
	let searching = 0;
	// Work was just handed over: the next answer only says so, or it would be handed over again.
	let passedOn = false;
	const search = (query: string) => {
		searching++;
		tell(`Searching for "${query}". Say so in a few words and go on.`);
		void lookUp(userId, query).then((found) => {
			searching--;
			tell(`Found: ${found}`);
		});
	};
	t.signal?.addEventListener("abort", inbox.wake);
	const mouth = await t.open({ hear, tell });
	line = mouth;
	try {
		if (t.note || !lines.length) tell(t.note ?? GREET);
		while (Date.now() < t.until && !t.signal?.aborted) {
			if (!(await inbox.wait(SILENCE_MS))) {
				if (meeting || mouth.speaking()) continue;
				ended = "nobody spoke for a minute";
				break;
			}
			const { pcm, news } = inbox.take();
			if (!pcm.length && !news) continue;
			const sound = pcm.length ? wav(pcm) : undefined;
			const messages = await messagesOf(brief, lines, sound);
			if (sound) {
				const who = meeting?.speaker();
				const text = words(userId, sound, pcm.length / 32_000);
				const said = who ? text.then((t) => `${who}: ${t}`) : text;
				add("them", said);
				if (meeting && !news && !(await meeting.forMe(said))) continue;
			}
			const mine = new AbortController();
			cut = mine;
			const only = searching || passedOn ? "none" : undefined;
			const r = await answer(
				userId,
				messages,
				(piece) => void (mine.signal.aborted || mouth.say(piece)),
				mine.signal,
				// Asked again while one runs, it would search for the same thing for ever.
				only,
			);
			passedOn = false;
			if (cut === mine) cut = undefined;
			if (r.said)
				add("you", r.said + (mine.signal.aborted ? " (cut off)" : ""));
			if (!r.calls.length && !only && promisesToCheck(r.said))
				r.calls = (
					await answer(userId, messages, () => {}, mine.signal, "look_up")
				).calls;
			for (const c of r.calls) {
				if (c.name === "look_up") search(c.arg);
				if (c.name === "hang_up") ended = GOODBYE;
				if (c.name !== "hand_over") continue;
				if (t.handOver) {
					passedOn = true;
					tell(t.handOver(c.arg));
				} else task = c.arg;
			}
			if (saysGoodbye(r.said)) ended = GOODBYE;
			if (task !== undefined || ended === GOODBYE) {
				while (mouth.speaking()) await new Promise((d) => setTimeout(d, 100));
				break;
			}
		}
	} finally {
		t.signal?.removeEventListener("abort", inbox.wake);
		cut?.abort();
		await mouth.close();
	}
	return { ended: task ? "work was handed over" : ended, task };
}
