import { afterEach, expect, test } from "bun:test";
import { falGet, falRun } from "../agent/lib/fal";
import {
	SONG_ACTIONS,
	type SongAction,
	songInput,
} from "../agent/lib/song/input";
import { timedLyrics } from "../agent/lib/song/lyrics";
import { songPlan } from "../agent/lib/song/plan";

const full = {
	fileId: "u/x",
	lyrics: "[Verse]\nla",
	prompt: "pop",
	start: 10,
	end: 20,
	track: "Vocals",
	gender: "female",
} as const;
const plan = (input: object, picked?: string, type?: string) => {
	const p = songPlan(songInput.parse(input), picked, type);
	if ("error" in p) throw new Error(p.error);
	return p;
};

// USD from each model's fal.ai page, 2027-01-01, plus $0.01 where Mureka is handed the file first.
test("every action costs what fal.ai asks for it", () => {
	const usd: Record<SongAction, number> = {
		song: 0.055,
		instrumental: 0.055,
		soundtrack: 0.11,
		extend: 0.11,
		remix: 0.21,
		edit: 0.11,
		add_track: 0.1,
		split: 0.2,
		read_lyrics: 0.02,
		describe: 0.1,
		sheet_music: 0.2,
		lyrics_video: 0.11,
	};
	for (const action of Object.keys(SONG_ACTIONS) as SongAction[]) {
		const p = plan({ ...full, action });
		expect([action, p.usd]).toEqual([action, expect.closeTo(usd[action], 6)]);
		expect(p.run).toStartWith("mureka/");
	}
	expect(plan({ ...full, action: "split", parts: "12" }).usd).toBe(0.7);
});

test("the picked version runs and is charged; no Mureka pick means the cheaper one", () => {
	const song = { action: "song", lyrics: "la", prompt: "pop", length: 180 };
	const cheap = plan(song, "google/lyria-3-clip-preview");
	expect([cheap.run, cheap.usd]).toEqual(["mureka/v9/generate/song", 0.045]);
	// V9 refuses a length.
	expect(cheap.body).not.toHaveProperty("duration");
	const best = plan(song, "fal/mureka-9.6");
	expect([best.run, best.usd]).toEqual(["mureka/v9.6/generate/song", 0.15]);
	expect(best.body.duration).toBe(180);
	expect(plan({ ...full, action: "remix" }, "fal/mureka-9.6").usd).toBe(0.51);
});

test("a song without lyrics is stopped: it would cost three to seven times more", () => {
	const ask = (input: object) => songPlan(songInput.parse(input), undefined);
	expect(ask({ action: "song", prompt: "pop" })).toEqual({
		error: "song needs lyrics",
	});
	expect(ask({ action: "extend", fileId: "x", lyrics: "la" })).toHaveProperty(
		"error",
	);
	expect(ask({ ...full, action: "edit", end: 12 })).toHaveProperty("error");
	expect(
		ask({ ...full, action: "extend", lyrics: "a".repeat(3001) }),
	).toHaveProperty("error");
});

test("a melody goes alone, and a video is sent as a video", () => {
	const melody = plan({ ...full, action: "song", use: "melody" });
	expect(melody.body).not.toHaveProperty("prompt");
	expect(melody.file?.purpose).toBe("melody");
	const film = plan({ ...full, action: "soundtrack" }, undefined, "video/mp4");
	expect(film.file?.field).toBe("video_id");
	expect(plan({ ...full, action: "edit" }).body.edit_start).toBe(10_000);
});

test("timed lyrics are short lines with seconds", () => {
	const line = { start: 1000, end: 2540, text: "hello", words: [{}] };
	expect(
		timedLyrics([
			{ section_type: "verse", start: 0, end: 9000, lines: [line] },
		]),
	).toBe("[verse 0.0-9.0]\n1.0-2.5 hello");
});

const real = globalThis.fetch;
afterEach(() => {
	globalThis.fetch = real;
});

test("fal keeps no history, our key goes to fal only, and its account errors stay private", async () => {
	const sent: RequestInit[] = [];
	globalThis.fetch = (async (_: string, init: RequestInit) => {
		sent.push(init);
		return new Response("User is locked. Exhausted balance", { status: 403 });
	}) as unknown as typeof fetch;
	const r = await falRun("a/b", {}, 1000);
	expect((sent[0].headers as Record<string, string>)["x-fal-store-io"]).toBe(
		"0",
	);
	expect(JSON.stringify(r)).not.toContain("balance");
	// A call that can cost money is made once.
	expect(sent).toHaveLength(1);
	expect(falGet("https://evil.example/requests/1")).rejects.toThrow();
	expect(falGet("https://queue.fal.run.evil.example/")).rejects.toThrow();
	expect(sent).toHaveLength(1);
});
