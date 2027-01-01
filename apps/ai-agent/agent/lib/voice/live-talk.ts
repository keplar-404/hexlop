import { ownOpenRouterKey } from "@repo/shared/own-openrouter";
import { db } from "../db";
import { newEars } from "./ears";
import { assertCanPay, newBill } from "./live-bill";
import { brokenBy, type LiveEvent, openLive } from "./live-socket";
import { newTurns } from "./live-turns";
import { lookUp } from "./look-up";
import { type Line, liveRules, openingOf, saysGoodbye } from "./prompt";
import { argOf } from "./speak-model";
import { OTHERS, type Talk } from "./talk-types";

const SILENCE_MS = 60_000;
// After hang_up it may still say its goodbye.
const BYE_MS = 1500;

// The same call as talk(), held by a model that listens and speaks on one open line: it finds the pauses
// and stops by itself when spoken over. Throws when the line can't be opened or breaks.
export async function liveTalk(t: Talk) {
	// On the user's own OpenRouter key the call costs no credits.
	const own = await ownOpenRouterKey(db(), t.userId);
	const free = async () => {};
	const opening = openLive(t.signal, own);
	await (own ? free() : assertCanPay(t.userId)).catch((e) => {
		opening.then((l) => l.close()).catch(() => {});
		throw e;
	});
	const line = await opening;
	const rules = await liveRules(t);
	const bill = own ? newBill(t.userId, free, free) : newBill(t.userId);
	const ears = newEars();
	const news: string[] = [];
	let said = "";
	let byeAt: number | undefined;
	let task: string | undefined;
	const turns = newTurns();
	let finish = (_ended: string) => {};
	let broke = (_e: unknown) => {};
	const over = new Promise<string>((done, fail) => {
		finish = done;
		broke = fail;
	});
	// It can break before anyone waits for it; the wait below still gets the error.
	over.catch(() => {});
	const add = (who: Line["who"], text: string) => {
		t.lines.push({ who, text });
		t.onLine?.({ who, text });
	};
	const tell = (text: string) => {
		add("note", text);
		news.push(text);
	};

	// Ten times a second for as long as the call lasts, so everything that waits is looked at here too.
	const hear = (pcm: Buffer) => {
		line.send({
			type: "input_audio_buffer.append",
			audio: pcm.toString("base64"),
		});
		const { talking, said: heard } = ears(pcm);
		turns.hears(talking);
		// Also a short "yes", and when the line never writes it down. A longer noise can end the live voice
		// too: better than leaving somebody without an answer.
		if (heard) turns.theySaid();
		if (t.meeting?.alone() === false) return finish(OTHERS);
		const now = Date.now();
		if (talking || mouth.speaking()) return turns.active();
		if (turns.stuck())
			return broke(new Error("The live voice stopped answering"));
		if (turns.busy()) return;
		if (byeAt && now - byeAt > BYE_MS)
			return finish(task ? "work was handed over" : "they said goodbye");
		if (now > t.until) return finish("time is up");
		const text = news.shift();
		if (text) {
			turns.expect();
			line.send({ type: "response.create", response: { instructions: text } });
		} else if (turns.quietMs() > SILENCE_MS && !t.meeting && !t.waiting?.())
			finish("nobody spoke for a minute");
	};

	const work = async (name = "", arg: string) => {
		if (name === "hang_up") {
			byeAt = Date.now();
			return "Say bye if you haven't.";
		}
		if (name === "look_up") return lookUp(t.userId, arg);
		if (t.handOver) return t.handOver(arg);
		task = arg;
		byeAt = Date.now();
		return "Say in a few words that you'll see to it.";
	};
	const onEvent = (e: LiveEvent) => {
		const broken = brokenBy(e);
		if (broken) return broke(new Error(`The live voice failed: ${broken}`));
		if (e.type === "response.output_audio.delta" && e.delta) {
			turns.answers();
			mouth.say(Buffer.from(e.delta, "base64"));
		} else if (e.type === "response.output_audio_transcript.delta")
			said += e.delta ?? "";
		else if (e.type === "input_audio_buffer.speech_started") {
			turns.theySpeak();
			mouth.hush();
		} else if (
			e.type === "conversation.item.input_audio_transcription.completed"
		) {
			const words = e.transcript?.trim();
			if (!words) return;
			const who = t.meeting?.speaker();
			add("them", who ? `${who}: ${words}` : words);
			turns.theySaid();
		} else if (e.type === "response.function_call_arguments.done") {
			turns.works();
			work(e.name, argOf(e.arguments ?? ""))
				.then((output) => {
					line.send({
						type: "conversation.item.create",
						item: { type: "function_call_output", call_id: e.call_id, output },
					});
					// They wait for what it found.
					if (e.name === "look_up") turns.expect();
				})
				.catch(broke);
		} else if (e.type === "response.done") {
			turns.done();
			const cut = e.response?.status === "cancelled";
			if (cut) mouth.hush();
			const words = said.trim();
			said = "";
			if (words) add("you", words + (cut ? " (cut off)" : ""));
			if (!cut && saysGoodbye(words)) byeAt ??= Date.now();
		} else if (e.type === "openrouter.session.cost" && e.cost_dollars)
			bill.upTo(e.cost_dollars).catch(broke);
	};

	line.on(onEvent, (why) => broke(new Error(`The live voice broke: ${why}`)));
	line.start(rules);
	const hungUp = () => finish("hung up");
	t.signal?.addEventListener("abort", hungUp);
	if (t.signal?.aborted) hungUp();
	if (t.note || !t.lines.length) tell(openingOf(t));
	const mouth = await t.open({ hear, tell });
	try {
		return { ended: await over, task };
	} finally {
		t.signal?.removeEventListener("abort", hungUp);
		line.close();
		await mouth.close();
		await bill.close().catch((e) => console.error("call not paid", e));
	}
}
