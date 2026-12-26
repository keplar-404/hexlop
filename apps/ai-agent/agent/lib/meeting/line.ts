import { FRAME } from "../voice/ears";
import type { VoiceLine } from "../voice/line";
import { resample } from "./sound";

// The mouth: what a talk says, as MeetStream's commands. Google Meet plays everything as 48 kHz.
export function meetingLine(send: (command: object) => void): VoiceLine {
	let until = 0;
	let hushed = false;
	let odd = Buffer.alloc(0);
	return {
		speaking: () => Date.now() < until,
		say(piece) {
			const all = Buffer.concat([odd, piece]);
			const pcm = all.subarray(0, all.length - (all.length % 2));
			odd = Buffer.from(all.subarray(pcm.length));
			// Zoom and Teams stay silent after an interrupt until told otherwise.
			if (hushed) send({ command: "resume_audio", resume_id: "next" });
			hushed = false;
			until = Math.max(until, Date.now()) + pcm.length / 48;
			send({
				command: "sendaudio",
				audiochunk: resample(pcm, 24_000, 48_000).toString("base64"),
				sample_rate: 48_000,
				encoding: "pcm16",
				channels: 1,
				endianness: "little",
			});
		},
		hush() {
			until = 0;
			hushed = true;
			odd = Buffer.alloc(0);
			send({ command: "interrupt", action: "clear_audio_queue" });
		},
		close() {},
	};
}

// The ears: pieces of any length become even ones. Zoom sends nothing while nobody speaks, so silence
// is filled in, or a sentence would never end.
// ponytail: two people speaking at once on Zoom are heard one after the other; mix them if it matters.
export function evenPieces(hear: (pcm: Buffer) => void) {
	let rest = Buffer.alloc(0);
	let last = Date.now();
	const timer = setInterval(() => {
		if (Date.now() - last > 300) hear(Buffer.alloc(FRAME));
	}, 100);
	return {
		add(pcm: Buffer) {
			last = Date.now();
			rest = Buffer.concat([rest, pcm]);
			while (rest.length >= FRAME) {
				hear(rest.subarray(0, FRAME));
				rest = rest.subarray(FRAME);
			}
		},
		close: () => clearInterval(timer),
	};
}
