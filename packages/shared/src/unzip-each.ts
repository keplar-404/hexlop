import { Unzip, UnzipInflate } from "fflate";

export type Unzipped = { path: string; bytes: Uint8Array };

// A zip's files one after another, so only one is in memory at a time (twelve tracks as WAV are 600 MB).
// `max`: the most files, and the most bytes of one file (a small zip can unpack into a huge one).
export async function* unzipEach(
	zip: AsyncIterable<Uint8Array>,
	max: { files: number; bytes: number },
): AsyncGenerator<Unzipped> {
	const ready: Unzipped[] = [];
	let seen = 0;
	const uz = new Unzip((entry) => {
		if (entry.name.endsWith("/")) return;
		if (++seen > max.files) throw new Error("The zip has too many files.");
		const chunks: Uint8Array[] = [];
		let size = 0;
		entry.ondata = (err, chunk, final) => {
			if (err) throw err;
			size += chunk.byteLength;
			if (size > max.bytes) throw new Error(`${entry.name} is too big.`);
			chunks.push(chunk);
			if (final) ready.push({ path: entry.name, bytes: Buffer.concat(chunks) });
		};
		entry.start();
	});
	uz.register(UnzipInflate);
	for await (const chunk of zip) {
		uz.push(chunk);
		yield* ready.splice(0);
	}
	uz.push(new Uint8Array(), true);
	yield* ready.splice(0);
}
