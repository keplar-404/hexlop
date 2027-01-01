// TEMPORARY, paid: the real meeting code with recorded people, no database. Deleted after the run.
import { mock, test } from "bun:test";

const OUT = "/tmp/claude-1000/s/725164896776/scratchpad/voice";
const env = await Bun.file("/home/keplar/code/k4/.env").text();
const key = env.match(/^OPENROUTER_REALTIME_KEY=(.+)$/m)?.[1] as string;
process.env.OPENROUTER_API_KEY = key;
process.env.OPENROUTER_REALTIME_KEY = key;
const t0 = performance.now();
const log = (...a: unknown[]) =>
	console.log(`${((performance.now() - t0) / 1000).toFixed(1)}s`, ...a);
mock.module("@repo/shared/own-openrouter", () => ({
	ownOpenRouterKey: async () => undefined,
}));
const media = await import("../agent/lib/media");
mock.module("../agent/lib/media", () => ({
	...media,
	holdMedia: async () => ({ pay: async () => {}, free: async () => {} }),
}));
mock.module("../agent/lib/voice/live-bill", () => ({
	assertCanPay: async () => {},
	newBill: () => ({ upTo: async () => {}, close: async () => {} }),
}));
mock.module("../agent/lib/voice/words", () => ({
	words: async (_: string, sound: Buffer) => {
		const r = await media.openrouter("audio/transcriptions", {
			model: "openai/gpt-4o-mini-transcribe",
			input_audio: { data: sound.toString("base64"), format: "wav" },
		});
		return ((await r.json()) as { text: string }).text.trim();
	},
}));
mock.module("../agent/lib/search", () => ({
	searchWeb: async (q: string) => {
		log("   SEARCH:", q);
		await Bun.sleep(1200);
		return {
			results: [
				{
					title: "Weather",
					snippet: "Dhaka: light rain, 22 degrees, clearing by evening.",
				},
			],
		};
	},
}));
const shared = await import("@repo/shared/meetings");
mock.module("@repo/shared/meetings", () => ({
	...shared,
	notesAfter: async () => [],
}));
mock.module("../agent/lib/meeting/leave", () => ({
	leaveMeeting: async () => log("   LEFT"),
}));
mock.module("../agent/lib/meeting/listen", () => ({
	writeDown: async (_: string, who: string, text: string) =>
		log(`   ${who}: ${text}`),
}));
mock.module("../agent/lib/meeting/owner", () => ({
	sendTask: async (_: unknown, __: unknown, task: string) =>
		log("   WORK:", task),
}));
const gate = { ...(await import("../agent/lib/meeting/for-me")) };
mock.module("../agent/lib/meeting/for-me", () => ({
	...gate,
	isForMe: async (...a: Parameters<typeof gate.isForMe>) => {
		const r = await gate.isForMe(...a);
		log("   for me:", r);
		return r;
	},
}));
const { newLive } = await import("../agent/lib/meeting/live");
const { wav } = await import("../agent/lib/voice/ears");

// Who, voice, words, how many people are there from now on.
const SAID: [string, string, string, number][] = [
	["Rahim", "Charon", "কেপলার, ঢাকায় এখন কি বৃষ্টি হচ্ছে?", 3],
	["Sara", "Kore", "Keplar, email Rahim the launch plan by five.", 3],
];
const ask = async (voice: string, input: string) => {
	const file = Bun.file(`${OUT}/m48-${Bun.hash(voice + input)}.pcm`);
	if (await file.exists()) return Buffer.from(await file.arrayBuffer());
	const r = await media.openrouter("audio/speech", {
		model: "google/gemini-3.8-flash-lite-tts",
		voice,
		input,
		response_format: "pcm",
	});
	const b = Buffer.from(await r.arrayBuffer());
	let end = b.length - (b.length % 2);
	while (end > 9600 && Math.abs(b.readInt16LE(end - 2)) < 300) end -= 2;
	// 48 kHz, as a meeting sends it.
	const o = Buffer.alloc(end * 2);
	for (let i = 0; i < end / 2; i++) {
		o.writeInt16LE(b.readInt16LE(i * 2), i * 4);
		o.writeInt16LE(b.readInt16LE(i * 2), i * 4 + 2);
	}
	await Bun.write(file, o);
	return o;
};
const named = (name: string) => {
	const b = Buffer.from(name);
	return Buffer.concat([Buffer.from([b.length, 0]), b]);
};

test("meeting", async () => {
	const sounds = await Promise.all(SAID.map(([, v, t]) => ask(v, t)));
	let until = 0;
	let end = 0;
	const out: Buffer[] = [];
	const m = {
		id: "m",
		userId: "u",
		name: "Keplar",
		brief:
			"The product launch is on 15 February 2027. First finish the landing page, then Facebook ads.",
		timezone: "Asia/Dhaka",
		until: new Date(Date.now() + 110_000),
	};
	const live = newLive({} as never, m as never, [], (c) => {
		const s = c as { command: string; audiochunk?: string };
		if (s.command === "interrupt") until = 0;
		if (!s.audiochunk) return;
		const pcm = Buffer.from(s.audiochunk, "base64");
		if (end)
			log(
				`   >> STARTS ${Math.round(performance.now() - end)}ms after the last word`,
			);
		end = 0;
		until = Math.max(until, Date.now()) + pcm.length / 96;
		out.push(pcm);
	});
	live.people(2);
	let speaker = "Sara";
	const piece: Buffer[] = [];
	const silence = Buffer.alloc(9600);
	let asked = 0;
	let quiet = 0;
	let over = () => {};
	const done = new Promise<void>((d) => {
		over = d;
	});
	const tick = setInterval(() => {
		const next = piece.shift();
		const sound = next?.length === 9600 ? next : silence;
		live.hear(
			Buffer.concat([Buffer.from([1]), named("1"), named(speaker), sound]),
		);
		if (next) {
			if (!piece.length) end = performance.now();
			return;
		}
		const waiting = end && performance.now() - end < 6500;
		quiet = Date.now() < until || waiting ? 0 : quiet + 1;
		if (quiet < 18 || !out.length) return;
		quiet = 0;
		if (end) log("   (silent)");
		end = 0;
		const now = SAID[asked];
		if (!now) return over();
		speaker = now[0];
		live.people(now[3]);
		const s = sounds[asked++];
		for (let i = 0; i < s.length; i += 9600)
			piece.push(s.subarray(i, i + 9600));
		log(`[${now[0]}, ${now[3]} there] ${now[2]}`);
	}, 100);
	await Promise.race([done, Bun.sleep(95_000)]);
	clearInterval(tick);
	live.stop();
	await Bun.write(`${OUT}/meeting-full.wav`, wav(Buffer.concat(out), 48_000));
}, 105_000);
