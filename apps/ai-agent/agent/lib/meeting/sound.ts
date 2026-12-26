// MeetStream's sound pieces: byte 0 says how the rest is laid out (docs.meetstream.ai, 2026-12-26).
// 1: 48 kHz mono. 4: the rate in bytes 1 to 4, the channels in byte 5. Then who speaks, then the sound.
export function pieceOf(data: Buffer) {
	const plain = data[0] === 1;
	if (!plain && data[0] !== 4) return null;
	let at = plain ? 1 : 6;
	if (data.length < at + 4) return null;
	const [rate, channels] = plain
		? [48_000, 1]
		: [data.readUInt32LE(1), data[5]];
	const text = () => {
		if (at + 2 > data.length) return "";
		const from = at + 2;
		at = from + data.readUInt16LE(at);
		return data.toString("utf8", from, at);
	};
	text(); // The speaker's id.
	const speaker = text();
	if (!rate || !channels || at > data.length) return null;
	return {
		speaker: speaker === "NoSpeaker" ? "" : speaker,
		pcm: resample(data.subarray(at), rate, 16_000, channels),
	};
}

// 16-bit sound at another rate, by drawing straight lines between samples. Of several channels only
// the first is kept.
export function resample(pcm: Buffer, from: number, to: number, channels = 1) {
	const count = Math.floor(pcm.length / 2 / channels);
	const ratio = from / to;
	const out = Buffer.alloc(Math.floor(count / ratio) * 2);
	for (let i = 0; i < out.length / 2; i++) {
		const x = i * ratio;
		const n = Math.floor(x);
		const a = pcm.readInt16LE(n * channels * 2);
		const b = pcm.readInt16LE(Math.min(n + 1, count - 1) * channels * 2);
		out.writeInt16LE(Math.round(a + (b - a) * (x - n)), i * 2);
	}
	return out;
}
