import { type Meeting, notesAfter } from "@repo/shared/meetings";
import { db } from "../db";
import { NO_CREDITS } from "../media";
import type { Ops } from "../send-to-chat";
import type { Line } from "../voice/prompt";
import { type Ears, talk } from "../voice/talk";
import { isForMe } from "./for-me";
import { leaveMeeting } from "./leave";
import { evenPieces, meetingLine as mouth } from "./line";
import { writeDown } from "./listen";
import { sendTask } from "./owner";
import { pieceOf } from "./sound";

// Every task starts a paid turn in the owner's chat, and anyone in the call can ask for one.
const MAX_TASKS = 10;
const MAX_FAILS = 3;

// One meeting's conversation, on this server beside the agent's chat, which stays free for other work.
export function newLive(
	ops: Ops,
	m: Meeting,
	before: (Line & { id: number; text: string })[],
	send: (command: object) => void,
) {
	const stop = new AbortController();
	const lines: Line[] = before.map(({ who, text }) => ({ who, text }));
	// After a dropped line it still knows that this is a group.
	const speakers = new Set(
		before.flatMap((l) =>
			l.who === "them" ? l.text.split(/ \(chat\): |: /, 1) : [],
		),
	);
	let speaker = "";
	let people = 0;
	let spokeAt = 0;
	let tasks = 0;
	let chatAsked = false;
	let ears: (Ears & { add: (pcm: Buffer) => void }) | undefined;
	// With one person it is always for the agent: waiting for the text would cost 1 to 3 seconds.
	const forMe = (text: Promise<string> | string) =>
		people <= 2 && speakers.size < 2
			? true
			: Promise.resolve(text).then((said) =>
					isForMe(said, { name: m.name, lines, spokeAt }),
				);

	const save = async ({ who, text }: Line) => {
		const at = new Date();
		if (who === "you") spokeAt = Date.now();
		// Our own notes to the model aren't part of what was said.
		if (who === "note") return;
		const said = await text;
		await writeDown(m.id, who, said, at);
		if (who === "you" && chatAsked) {
			chatAsked = false;
			send({ command: "sendmsg", message: said, msg: said });
		}
	};
	const failed = (what: string) => (e: unknown) =>
		console.error(`meeting ${m.id}: ${what}`, e);

	// What the owner's chat wants said comes through the database: that runs elsewhere.
	let last = Math.max(0, ...before.map((l) => l.id));
	const poll = setInterval(async () => {
		const news = await notesAfter(db(), m.id, last).catch(() => []);
		for (const n of news) {
			if (n.id <= last) continue;
			last = n.id;
			ears?.tell(`Tell them this now, in your own words: ${n.text}`);
		}
	}, 2000);

	const once = () =>
		talk({
			userId: m.userId,
			brief: `Your name here is "${m.name}". This is an online meeting and may have several people in it. ${m.brief || "Listen, take notes and answer questions."}`,
			timezone: m.timezone,
			lines,
			until: m.until.getTime(),
			signal: stop.signal,
			async open({ hear, tell }) {
				const pieces = evenPieces(hear);
				ears = { hear, tell, add: pieces.add };
				return { ...mouth(send), close: pieces.close };
			},
			handOver(task) {
				if (++tasks > MAX_TASKS)
					return "No more work can be passed on in this call. Say so.";
				void sendTask(ops, m, task, lines).catch((e) => {
					failed("task not sent")(e);
					ears?.tell("That work could not be passed on. Say so.");
				});
				return "That work was passed on but is not done yet: a note comes when it is. The person you work for (nobody on the call) may have to approve it first. Say briefly that it is being worked on, and go on.";
			},
			meeting: {
				speaker: () => speaker,
				forMe,
			},
			onLine: (line) => void save(line).catch(failed("line not saved")),
		});

	async function run() {
		try {
			for (let fails = 0; !stop.signal.aborted; ) {
				try {
					await once();
					break;
				} catch (e) {
					failed("talk broke")(e);
					// Nothing left to pay with: staying would only cost more.
					if (++fails > MAX_FAILS || String(e).includes(NO_CREDITS)) break;
				}
			}
			// The socket closed: the meeting ended, or the bot connects again and goes on.
			if (!stop.signal.aborted)
				await leaveMeeting({ ...m, joinedAt: new Date() });
		} finally {
			clearInterval(poll);
		}
	}
	void run().catch(failed("not left"));

	return {
		hear(data: Buffer) {
			const piece = pieceOf(data);
			// Its own voice can come back in the meeting's sound.
			if (!piece || piece.speaker === m.name) return;
			if (piece.speaker) {
				speaker = piece.speaker;
				speakers.add(speaker);
			}
			ears?.add(piece.pcm);
		},
		async chat(from: string, text: string) {
			if (from === m.name) return; // Zoom sends its own back: it answered itself without end.
			const said = { who: "them", text: `${from} (chat): ${text}` } as const;
			void save(said).catch(failed("line not saved"));
			if (!(await forMe(said.text))) {
				lines.push(said);
				return;
			}
			chatAsked = true;
			ears?.tell(`${from} wrote in the meeting chat: "${text}". Answer aloud.`);
		},
		people(count: number) {
			people = count;
		},
		stop: () => stop.abort(),
	};
}
