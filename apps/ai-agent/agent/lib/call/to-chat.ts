import { type Ops, sendToChat } from "../send-to-chat";
import type { Line } from "../voice/prompt";
import { lastWritten, written } from "../voice/written";
import type { Caller } from "./hello";

const ME = "Me: ";

// One turn in the agent's chat. An issuer of its own each: it waits for a running turn to end, and never
// cancels something there that waits for the user's OK.
const send = (
	ops: Ops,
	c: Caller,
	turn: { mode: string; note: string; text: string },
) => {
	const key = `voice-call:${crypto.randomUUID()}`;
	const { userId, chatId, model, timezone } = c;
	const { mode, note, text } = turn;
	return sendToChat(
		ops,
		{ userId, chatId, mode, model, timezone, from: {}, note, issuer: key },
		text,
		key,
	);
};

// Work asked for in the call, done by the agent's chat with the user's own mode and model. Resolves to
// what the voice should tell them.
export async function doWork(
	ops: Ops,
	c: Caller,
	task: string,
	lines: Line[],
	signal: AbortSignal,
) {
	const turn = await send(ops, c, {
		mode: c.mode,
		note: `The user asked for this aloud in a voice call that is still going on; speech recognition may have misheard a name or number. Your reply is told to them in the call: start with the result in one to three short sentences. What was said just before (Me is the user):\n${await lastWritten(lines, ME)}`,
		text: `From our voice call: ${task}`,
	});
	const done = await turn?.result({ signal });
	if (!done || done.status === "failed")
		return `This work failed: "${task}". Why: ${done?.error?.message ?? "not known"} Tell them that and the reason in one sentence.`;
	if (done.interactions.length)
		return `This work waits for the user's OK or answer in the chat: "${task}". Ask them to make the call window small and answer the card in the chat. The result will be there too.`;
	return `This work is done: "${task}". The result: ${(done.reply ?? "").slice(0, 2000)}\nTell them the result in one or two sentences. The full text is in the chat.`;
}

const clock = (ms: number) =>
	`${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

// After the call its words go into the chat, so both sides can go on from there. In Plan mode: it sums
// up and starts nothing. The first line is what the website draws as a card (call-card.tsx).
export async function saveCall(
	ops: Ops,
	c: Caller,
	lines: Line[],
	lasted: number,
) {
	if (!lines.some((l) => l.who === "them")) return;
	await send(ops, c, {
		mode: "plan",
		note: "Hexlop sent this by itself: it is the transcript of the voice call the user just had with you (you are You), written down by speech recognition. Reply in one or two short sentences: what came out of it, and what is still open, if anything. Start no work.",
		text: `Voice call · ${clock(lasted)}\n\n${await written(lines, ME)}`,
	});
}
