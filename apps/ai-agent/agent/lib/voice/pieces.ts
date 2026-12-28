import { FRAME } from "./ears";

// The ears: pieces of any length become even ones. Zoom and a muted browser send nothing while nobody
// speaks, so silence is filled in, or a sentence would never end.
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

// The mouth: the model's sound (24 kHz, 16 bit) can break off inside a sample; half a one waits for the
// next piece. Also knows when what was sent so far has been said.
export function wholeSamples() {
	let until = 0;
	let odd = Buffer.alloc(0);
	return {
		speaking: () => Date.now() < until,
		add(piece: Buffer) {
			const all = Buffer.concat([odd, piece]);
			const pcm = all.subarray(0, all.length - (all.length % 2));
			odd = Buffer.from(all.subarray(pcm.length));
			until = Math.max(until, Date.now()) + pcm.length / 48;
			return pcm;
		},
		clear() {
			until = 0;
			odd = Buffer.alloc(0);
		},
	};
}
