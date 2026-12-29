import { newEars } from "./ears";
import { assertCanPay, newBill } from "./live-bill";
import { brokenBy, type LiveEvent, openLive } from "./live-socket";
import { lookUp } from "./look-up";
import { GREET_OWNER, type Line, saysGoodbye, systemOf } from "./prompt";
import { argOf } from "./speak-model";
import type { Talk } from "./talk-types";

const SILENCE_MS = 60_000;
// After hang_up it may still say its goodbye.
const BYE_MS = 1500;
// An answer was asked for or begun, and nothing more came.
const STUCK_MS = 15_000;

// The same call as talk(), held by a model that listens and speaks on one open line: it finds the pauses
// and stops by itself when spoken over. Throws when the line can't be opened or breaks.
export async function liveTalk(t: Talk) {
	const opening = openLive(t.signal);
	await assertCanPay(t.userId).catch((e) => {
		opening.then((l) => l.close()).catch(() => {});
		throw e;
	});
	const line = await opening;
	const bill = newBill(t.userId);
	const ears = newEars();
	const news: string[] = [];
	let said = "";
	let busy = false;
	let byeAt: number | undefined;
	let active = Date.now();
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
		const { talking } = ears(pcm);
		const now = Date.now();
		if (talking || mouth.speaking()) {
			active = now;
			return;
		}
		if (busy) {
			if (now - active > STUCK_MS)
				broke(new Error("The live voice stopped answering"));
			return;
		}
		if (byeAt && now - byeAt > BYE_MS) return finish("they said goodbye");
		if (now > t.until) return finish("time is up");
		const text = news.shift();
		if (text) {
			busy = true;
			active = now;
			line.send({ type: "response.create", response: { instructions: text } });
		} else if (now - active > SILENCE_MS && !t.waiting?.())
			finish("nobody spoke for a minute");
	};

	const work = async (name = "", arg: string) => {
		if (name === "hang_up") {
			byeAt = Date.now();
			return "Say bye if you haven't.";
		}
		if (name === "look_up") return lookUp(t.userId, arg);
		return t.handOver?.(arg) ?? "Not possible in this call.";
	};
	const onEvent = (e: LiveEvent) => {
		const broken = brokenBy(e);
		if (broken) return broke(new Error(`The live voice failed: ${broken}`));
		if (e.type === "response.output_audio.delta" && e.delta) {
			busy = true;
			active = Date.now();
			mouth.say(Buffer.from(e.delta, "base64"));
		} else if (e.type === "response.output_audio_transcript.delta")
			said += e.delta ?? "";
		else if (e.type === "input_audio_buffer.speech_started") mouth.hush();
		else if (
			e.type === "conversation.item.input_audio_transcription.completed"
		) {
			if (e.transcript?.trim()) add("them", e.transcript.trim());
		} else if (e.type === "response.function_call_arguments.done")
			work(e.name, argOf(e.arguments ?? ""))
				.then((output) =>
					line.send({
						type: "conversation.item.create",
						item: { type: "function_call_output", call_id: e.call_id, output },
					}),
				)
				.catch(broke);
		else if (e.type === "response.done") {
			busy = false;
			active = Date.now();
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
	line.start(systemOf(t));
	const hungUp = () => finish("hung up");
	t.signal?.addEventListener("abort", hungUp);
	if (t.signal?.aborted) hungUp();
	if (!t.lines.length) tell(GREET_OWNER);
	const mouth = await t.open({ hear, tell });
	try {
		return { ended: await over };
	} finally {
		t.signal?.removeEventListener("abort", hungUp);
		line.close();
		await mouth.close();
		await bill.close().catch((e) => console.error("call not paid", e));
	}
}
