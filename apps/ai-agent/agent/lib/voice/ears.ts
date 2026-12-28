// Finds where somebody speaks in a stream of 0.1 s pieces (16 kHz, 16 bit, mono).
export const FRAME = 3200;
// This long a pause means it is the agent's turn: shorter cuts people off, longer feels slow.
const PAUSE = 6;
// After a word or two people are often still thinking ("Just…", "Can you…"): they get twice as long.
const THINKING = 12;
const FEW_WORDS = 12;
const LONGEST = 300;

const loudness = (pcm: Buffer) => {
	let sum = 0;
	for (let i = 0; i < pcm.length; i += 2) sum += pcm.readInt16LE(i) ** 2;
	return Math.sqrt(sum / (pcm.length / 2));
};

export function newEars() {
	// The room's own noise: drops at once in a pause, climbs slowly, so a fan stops counting as speech.
	let noise = 60;
	let kept: Buffer[] = [];
	let before: Buffer[] = [];
	let loud = 0;
	let quiet = 0;
	return (pcm: Buffer): { talking: boolean; said?: Buffer } => {
		const level = loudness(pcm);
		noise = Math.min(Math.max(level, 40), noise * 1.02, 2000);
		if (level > Math.max(200, noise * 3)) {
			loud++;
			quiet = 0;
			kept.push(...before, pcm);
			before = [];
		} else if (kept.length) {
			quiet++;
			kept.push(pcm);
		} else before = [...before, pcm].slice(-3);
		if (
			kept.length < LONGEST &&
			(!kept.length || quiet < (loud < FEW_WORDS ? THINKING : PAUSE))
		)
			return { talking: loud >= 3 };
		// A click or a cough isn't an answer.
		const said = loud >= 3 ? Buffer.concat(kept) : undefined;
		kept = [];
		loud = 0;
		quiet = 0;
		return { talking: false, said };
	};
}

export function wav(pcm: Buffer, rate = 16_000) {
	const h = Buffer.alloc(44);
	h.write("RIFF", 0);
	h.writeUInt32LE(36 + pcm.length, 4);
	h.write("WAVEfmt ", 8);
	h.writeUInt32LE(16, 16);
	h.writeUInt16LE(1, 20);
	h.writeUInt16LE(1, 22);
	h.writeUInt32LE(rate, 24);
	h.writeUInt32LE(rate * 2, 28);
	h.writeUInt16LE(2, 32);
	h.writeUInt16LE(16, 34);
	h.write("data", 36);
	h.writeUInt32LE(pcm.length, 40);
	return Buffer.concat([h, pcm]);
}
