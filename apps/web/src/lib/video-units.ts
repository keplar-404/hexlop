// Cuts the live view's raw H.264 into pictures. Each starts with an "access unit delimiter"
// (00 00 00 01 09, computer-video.ts), so one is complete when the next one starts.
export function videoUnits(onUnit: (unit: Uint8Array, key: boolean) => void) {
	let buf = new Uint8Array(0);
	return (chunk: Uint8Array) => {
		const seen = buf.length;
		const all = new Uint8Array(seen + chunk.length);
		all.set(buf);
		all.set(chunk, seen);
		let start = 0;
		// Four bytes back: a mark can be split between two chunks.
		for (let i = Math.max(1, seen - 4); i + 4 < all.length; i++) {
			if (!startsAt(all, i) || all[i + 4] !== 9) continue;
			const unit = all.subarray(start, i);
			onUnit(unit, isKey(unit));
			start = i;
		}
		buf = all.slice(start);
	};
}

const startsAt = (b: Uint8Array, i: number) =>
	b[i] === 0 && b[i + 1] === 0 && b[i + 2] === 0 && b[i + 3] === 1;

// A picture that stands alone carries the stream's settings (type 7) right after its delimiter.
function isKey(unit: Uint8Array) {
	for (let i = 4; i < Math.min(unit.length - 3, 64); i++)
		if (unit[i] === 0 && unit[i + 1] === 0 && unit[i + 2] === 1)
			if ((unit[i + 3] & 31) === 7) return true;
	return false;
}
