// BMP, the picture format of old Windows programs.
// ponytail: no packed ones (RLE) and none with 16 bits a dot; they come out as "can't read".
export function bmp(data: Uint8Array) {
	const d = new DataView(data.buffer, data.byteOffset, data.length);
	const width = d.getInt32(18, true);
	const tall = d.getInt32(22, true);
	const bits = d.getUint16(28, true);
	const height = Math.abs(tall);
	const packed = ![0, 3].includes(d.getUint32(30, true));
	if (packed || ![1, 4, 8, 24, 32].includes(bits)) throw new Error("this BMP");
	const from = d.getUint32(10, true);
	const colors = 14 + d.getUint32(14, true);
	const line = Math.ceil((width * bits) / 32) * 4;
	if (width < 1 || from + line * height > data.length) throw new Error("cut");
	const out = new Uint8Array(width * height * 3);
	for (let y = 0; y < height; y++) {
		// The last line comes first, unless the height is negative.
		const row = from + line * (tall > 0 ? height - 1 - y : y);
		for (let x = 0; x < width; x++) {
			let at = row + (x * bits) / 8;
			if (bits <= 8) {
				const byte = data[row + ((x * bits) >> 3)];
				const shift = 8 - bits - ((x * bits) % 8);
				at = colors + ((byte >> shift) & (2 ** bits - 1)) * 4;
			}
			const to = (y * width + x) * 3;
			out[to] = data[at + 2];
			out[to + 1] = data[at + 1];
			out[to + 2] = data[at];
		}
	}
	return { data: out, width, height };
}
