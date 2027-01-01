import type { Turn } from "../meeting/reaction";
import { newEars, wav } from "./ears";
import { newFillers } from "./fillers";
import { newInbox } from "./inbox";
import type { VoiceLine } from "./line";
import { newSearch } from "./look-up";
import {
	type Line,
	messagesOf,
	openingOf,
	promisesToCheck,
	saysGoodbye,
} from "./prompt";
import { answer } from "./reply";
import type { Talk } from "./talk-types";
import { words } from "./words";

const SILENCE_MS = 60_000;
const GOODBYE = "they said goodbye";

// Talks until the call is over, work is handed over, nobody speaks for a minute, or time is up.
export async function talk(t: Talk) {
	const { userId, lines, meeting } = t;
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
	let heard: ReturnType<typeof ears> = { talking: false };
	let line: VoiceLine | undefined;
	const hear = (pcm: Buffer) => {
		heard = ears(pcm);
		// Somebody talks over the agent: it stops, as a person would.
		if (heard.talking && (cut || line?.speaking())) {
			if (!cut)
				add("note", "They spoke over you: they may not have heard it all.");
			cut?.abort();
			cut = undefined;
			void line?.hush();
		}
		if (heard.said) inbox.hear(heard.said);
	};
	let ended = "time is up";
	let task: string | undefined;
	// Work was just handed over: the next answer only says so, or it would be handed over again.
	let passedOn = false;
	t.signal?.addEventListener("abort", inbox.wake);
	const mouth = await t.open({ hear, tell });
	line = mouth;
	const fillers = newFillers(mouth, lines);
	const quiet = () => !!line && !heard.talking;
	const search = newSearch(userId, tell, add, fillers.say, quiet);
	try {
		if (t.note || !lines.length) tell(openingOf(t));
		while (Date.now() < t.until && !t.signal?.aborted) {
			if (!(await inbox.wait(SILENCE_MS))) {
				if (meeting || mouth.speaking() || t.waiting?.()) continue;
				ended = "nobody spoke for a minute";
				break;
			}
			const { pcm, news } = inbox.take();
			const heardAt = Date.now();
			if (!pcm.length && !news) continue;
			const sound = pcm.length ? wav(pcm) : undefined;
			const messages = messagesOf(t, sound);
			let turn: Turn | undefined;
			if (sound) {
				const who = meeting?.speaker();
				const text = words(userId, sound, pcm.length / 32_000);
				const said = who ? text.then((t) => `${who}: ${t}`) : text;
				add("them", said);
				const forMe = !meeting || news || (await meeting.forMe(said));
				if (!forMe) continue;
				if (forMe !== true) turn = forMe;
			}
			const mine = new AbortController();
			cut = mine;
			const thinking = fillers.thinking(sound && heardAt, mine.signal);
			// The user's own words start work, never news: told of a failed job, it started it again (2026-12-28).
			const only =
				passedOn || (t.owner && !sound)
					? "none"
					: search.busy()
						? "no_search"
						: turn?.check
							? "look_up"
							: undefined;
			const r = await answer(
				userId,
				await messages,
				(piece) => {
					thinking.stop();
					if (!mine.signal.aborted) mouth.say(piece);
				},
				mine.signal,
				{ only, first: turn?.first },
			).finally(thinking.stop);
			passedOn = false;
			if (cut === mine) cut = undefined;
			if (r.said)
				add("you", r.said + (mine.signal.aborted ? " (cut off)" : ""));
			if (!r.calls.length && !only && !turn?.first && promisesToCheck(r.said))
				r.calls = (
					await answer(userId, await messages, () => {}, mine.signal, {
						only: "look_up",
					})
				).calls;
			for (const c of r.calls) {
				if (c.name === "look_up") search.start(c.arg, r.said);
				if (c.name === "hang_up") ended = GOODBYE;
				if (c.name !== "hand_over") continue;
				if (t.handOver) {
					passedOn = true;
					if (!r.said) fillers.say("work");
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
		line = undefined;
		await mouth.close();
	}
	return { ended: task ? "work was handed over" : ended, task };
}
