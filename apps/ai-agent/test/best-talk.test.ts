import { expect, test } from "bun:test";
import { newBestTalk } from "../agent/lib/voice/best-talk";
import type { Line } from "../agent/lib/voice/prompt";
import { OTHERS, type Talk } from "../agent/lib/voice/talk-types";

const call = (more: Partial<Talk> = {}): Talk => ({
	userId: "u",
	brief: "b",
	timezone: "UTC",
	lines: [],
	until: 0,
	open: async () => {
		throw new Error("not opened here");
	},
	...more,
});

// `live`: how the live voice ends, one after the other.
function fake(live: (() => string)[], ready = true) {
	const used: [string, string | undefined][] = [];
	const errors: unknown[] = [];
	const talk = newBestTalk((e) => errors.push(e), {
		ready: () => ready,
		live: async (t) => {
			used.push(["live", t.note]);
			return { ended: (live.shift() ?? (() => "bye"))(), task: undefined };
		},
		other: async (t) => {
			used.push(["other", t.note]);
			return { ended: "bye", task: undefined };
		},
	});
	return { talk, used, errors, names: () => used.map(([name]) => name) };
}
const breaks = (why: string) => () => {
	throw new Error(why);
};
const meeting = (alone: boolean) => ({
	alone: () => alone,
	speaker: () => "Rahim",
	forMe: () => true as const,
});

test("one person gets the live voice, a group never does", async () => {
	const one = fake([]);
	await one.talk(call({ meeting: meeting(true) }));
	expect(one.names()).toEqual(["live"]);
	const group = fake([]);
	await group.talk(call({ meeting: meeting(false) }));
	expect(group.names()).toEqual(["other"]);
	const noKey = fake([], false);
	await noKey.talk(call());
	expect(noKey.names()).toEqual(["other"]);
});

test("when others join, the other voice goes on without greeting again", async () => {
	const f = fake([() => OTHERS]);
	await f.talk(call({ note: "say hi", meeting: meeting(true) }));
	expect(f.used).toEqual([
		["live", "say hi"],
		["other", undefined],
	]);
});

test("a live voice that breaks is replaced, and the caller isn't left waiting", async () => {
	const lines: Line[] = [{ who: "them", text: "Hello?" }];
	const f = fake([breaks("down")]);
	await f.talk(call({ lines }));
	expect(f.names()).toEqual(["live", "other"]);
	expect(f.used[1][1]).toContain("The line broke");
	expect(f.errors.length).toBe(1);
	// It doesn't try the broken one again.
	await f.talk(call({ lines }));
	expect(f.names()).toEqual(["live", "other", "other"]);
});

test("without credits no other voice is tried", async () => {
	const { NO_CREDITS } = await import("../agent/lib/media");
	const f = fake([breaks(NO_CREDITS)]);
	await expect(f.talk(call())).rejects.toThrow(NO_CREDITS);
	expect(f.names()).toEqual(["live"]);
});
