import { expect, test } from "bun:test";
import { zipSync } from "fflate";
import { falModel, falModels } from "./fal-models";
import { mediaModels, videoModelId } from "./models";
import { unzipEach } from "./unzip-each";
import { fitVideo } from "./video-fit";

test("a fal model is never mistaken for an OpenRouter one, and has a price", () => {
	const all = Object.values(falModels).flat();
	expect(new Set(all.map((m) => m.id)).size).toBe(all.length);
	for (const m of all) expect(m.id).toStartWith("fal/");
	for (const m of falModels.video) {
		expect(videoModelId.safeParse(m.id).success).toBe(false);
		for (const usd of Object.values(m.price)) expect(usd).toBeGreaterThan(0);
	}
	for (const m of falModels.image) expect(m.price).toBeGreaterThan(0);
	for (const m of falModels.music) expect(m.song).toBeGreaterThan(0);
	expect(falModel("video", "fal/mureka-9")).toBeUndefined();
	expect(falModel("music", undefined)).toBeUndefined();
});

test("the Lyria models stay", () => {
	expect(mediaModels.music.map((m) => m.name)).toEqual([
		"Lyria 3 Clip",
		"Lyria 3 Pro",
	]);
});

test("a fal video is priced at the size it is made in", () => {
	const ask = { seconds: 2, resolution: "1080p", aspectRatio: "1:1" } as const;
	expect(fitVideo("fal/kling-4-flash", ask)).toEqual({
		...ask,
		seconds: 3,
		resolution: "720p",
	} as never);
});

const read = async (zip: Uint8Array, max = { files: 5, bytes: 1000 }) => {
	// In small pieces, as a download comes.
	async function* pieces() {
		for (let i = 0; i < zip.length; i += 7) yield zip.subarray(i, i + 7);
	}
	const out: Record<string, number> = {};
	for await (const f of unzipEach(pieces(), max))
		out[f.path] = f.bytes.byteLength;
	return out;
};

test("a zip gives its files one by one, packed or not", async () => {
	const files = {
		"vocals.mp3": new Uint8Array(500).fill(7),
		"a/b.mid": new Uint8Array(3),
	};
	const want = { "vocals.mp3": 500, "a/b.mid": 3 };
	expect(await read(zipSync(files))).toEqual(want);
	expect(await read(zipSync(files, { level: 0 }))).toEqual(want);
});

test("a zip that unpacks into too much is stopped", async () => {
	const big = zipSync({ "x.wav": new Uint8Array(1_000_000) });
	expect(read(big)).rejects.toThrow("too big");
	const many = zipSync(
		Object.fromEntries([..."abcdefg"].map((n) => [n, new Uint8Array(1)])),
	);
	expect(read(many)).rejects.toThrow("too many");
});
