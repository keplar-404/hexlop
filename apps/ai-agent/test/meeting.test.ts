import { expect, test } from "bun:test";
import { idOfKey, keyOf } from "../agent/lib/meeting/api";
import { paidHours } from "../agent/lib/meeting/bill";
import { chatOf, endOf, fromControl } from "../agent/lib/meeting/events";
import { byRule } from "../agent/lib/meeting/for-me";
import { turnOf } from "../agent/lib/meeting/reaction";
import { pieceOf, resample } from "../agent/lib/meeting/sound";
import { MEETING_URL } from "../agent/lib/meeting/url";

test("only an address we made opens a meeting's sound", () => {
	process.env.MEETSTREAM_API_KEY = "test";
	const key = keyOf("m1");
	expect(idOfKey(key)).toBe("m1");
	expect(idOfKey(key.replace("m1", "m2"))).toBeNull();
	expect(idOfKey("m1")).toBeNull();
	expect(idOfKey("m1.")).toBeNull();
	// Without our secret anybody could make one.
	process.env.MEETSTREAM_API_KEY = "";
	expect(idOfKey(keyOf("m1"))).toBeNull();
});

test("a meeting is billed from its start, and never past the time the bot must be gone", () => {
	const at = (minute: number) => new Date(minute * 60_000);
	const m = { startsAt: at(0), until: at(60) };
	expect(paidHours(m, at(30))).toBe(0.5);
	expect(paidHours(m, at(60 * 24))).toBeCloseTo(70 / 60);
	// Called off before it began.
	expect(paidHours(m, at(-5))).toBe(0);
});

const samples = (...n: number[]) => Buffer.from(new Int16Array(n).buffer);
const named = (name: string) => {
	const b = Buffer.from(name);
	return Buffer.concat([Buffer.from([b.length, 0]), b]);
};

test("both kinds of sound piece are read, a broken one is skipped", () => {
	const sound = samples(...Array<number>(480).fill(1000));
	const plain = Buffer.concat([
		Buffer.from([1]),
		named("7"),
		named("Zoë"),
		sound,
	]);
	expect(pieceOf(plain)).toMatchObject({ speaker: "Zoë" });
	expect(pieceOf(plain)?.pcm).toHaveLength(320);
	const head = Buffer.from([4, 0, 0, 0, 0, 2]);
	head.writeUInt32LE(32_000, 1);
	const stereo = Buffer.concat([
		head,
		named("NoSpeaker"),
		named("NoSpeaker"),
		sound,
	]);
	// 240 moments of two channels at 32 kHz are 120 at 16 kHz.
	expect(pieceOf(stereo)).toMatchObject({ speaker: "" });
	expect(pieceOf(stereo)?.pcm).toHaveLength(240);
	expect(pieceOf(Buffer.from('{"type":"ready"}'))).toBeNull();
	expect(pieceOf(Buffer.from([1, 255, 255, 1, 2, 3]))).toBeNull();
	expect(resample(samples(0, 100), 1, 2)).toEqual(samples(0, 50, 100, 100));
});

test("without the model it answers when named or right after it spoke", () => {
	const at = { name: "Sales helper", spokeAt: 0 };
	expect(byRule("What do you think, sales helper?", at)).toBe(true);
	expect(byRule("Our sales went up", { ...at, name: "Ann" })).toBe(false);
	expect(byRule("See you there", at)).toBe(false);
	expect(byRule("See you there", { ...at, spokeAt: Date.now() })).toBe(true);
});

test("the end of a meeting is told apart from other news", () => {
	const end = (o: object) => endOf(JSON.stringify(o));
	expect(end({ event: "bot.inmeeting" })).toBeNull();
	expect(end({ event: "audio.processed" })).toBeNull();
	expect(endOf("not json")).toBeNull();
	expect(end({ event: "bot.stopped", bot_event: "bot.kicked" })).toEqual({
		failed: null,
		free: false,
	});
	expect(
		end({ event: "bot.stopped", bot_event: "bot.failed", message: "Bad link" }),
	).toEqual({ failed: "Bad link", free: true });
	expect(end({ event: "bot.done", bot_status: "Done" })?.failed).toBeNull();
	// Called off before it began (real event, 2026-12-28): not a failure, so nobody is told.
	expect(
		end({
			event: "bot.stopped",
			bot_event: "bot.stopped",
			bot_status: "Stopped",
			message: "Bot stopped via API request before it joined the meeting",
		})?.failed,
	).toBeNull();
	expect(end({ event: "bot.done", bot_status: "NotAllowed" })?.failed).toBe(
		"bot.done",
	);
	expect(fromControl('{"command":"meeting_ready"}')?.ready).toBe(true);
	expect(
		chatOf(
			'{"event":"participant_events.chat_message","data":{"data":{"action":"chat_message","chat_message":{"sender":{"name":"Zoë","full_name":"Zoë Ray"},"text":"hi","to":"everyone"}}}}',
		),
	).toEqual({ from: "Zoë Ray", text: "hi" });
});

test("only Zoom, Meet and Teams links", () => {
	for (const ok of [
		"https://us02web.zoom.us/j/123?pwd=x",
		"https://meet.google.com/abc-defg-hij",
		"https://teams.microsoft.com/l/meetup-join/x",
	])
		expect(MEETING_URL.test(ok)).toBe(true);
	for (const bad of [
		"http://zoom.us/j/1",
		"https://evilzoom.us/j/1",
		"https://zoom.us.evil.com/j/1",
		"https://evil.com/?https://zoom.us/j/1",
	])
		expect(MEETING_URL.test(bad)).toBe(false);
});

test("a reaction is read, and nothing else is taken for one", () => {
	const none = { first: "", check: false };
	expect(turnOf("yes: Oh, congratulations!")).toEqual({
		first: "Oh, congratulations!",
		check: false,
	});
	expect(turnOf("check: দেখি ঢাকায় বৃষ্টি হচ্ছে কিনা।\nmore")).toEqual({
		first: "দেখি ঢাকায় বৃষ্টি হচ্ছে কিনা।",
		check: true,
	});
	expect(turnOf("yes:")).toEqual(none);
	expect(turnOf(`yes: ${"word ".repeat(30)}`)).toEqual(none);
	expect(turnOf("I can't tell")).toEqual(none);
});
