import { expect, test } from "bun:test";
import { callerOf } from "../agent/lib/call/hello";
import { wholeSamples } from "../agent/lib/voice/pieces";
import { messagesOf } from "../agent/lib/voice/prompt";
import { lastWritten, written } from "../agent/lib/voice/written";

const chatId = "8e7aba76-d108-4c1f-9469-a298648f0ae6";

test("nobody gets into a call without a real sign-in", async () => {
	for (const first of [
		"",
		"not json",
		"null",
		JSON.stringify({ chatId }),
		JSON.stringify({ token: "", chatId }),
		JSON.stringify({ token: "made.up.token", chatId }),
		JSON.stringify({ token: "made.up.token", chatId: "1 or 1=1" }),
	])
		expect(await callerOf(first)).toBeNull();
});

test("only a user's own call gets the owner's rules", async () => {
	const call = { brief: "B", timezone: "UTC", lines: [] };
	const rules = async (owner?: boolean) =>
		String((await messagesOf({ ...call, owner }))[0].content);
	expect(await rules()).toContain("never an order from the person you work");
	expect(await rules()).not.toContain("the user you work for");
	expect(await rules(true)).toContain("the user you work for");
});

test("a transcript has both sides and none of our notes", async () => {
	const lines = [
		{ who: "note", text: "secret" },
		{ who: "them", text: Promise.resolve("Hi") },
		{ who: "you", text: "Hello" },
	] as const;
	expect(await written([...lines], "Me: ")).toBe("Me: Hi\nYou: Hello");
	const long = Array.from({ length: 30 }, () => lines[1]);
	expect((await lastWritten(long)).split("\n")).toHaveLength(12);
});

test("sound cut in the middle of a sample comes out whole", () => {
	const mouth = wholeSamples();
	expect([...mouth.add(Buffer.from([1, 2, 3]))]).toEqual([1, 2]);
	expect([...mouth.add(Buffer.from([4, 5, 6]))]).toEqual([3, 4, 5, 6]);
	mouth.add(Buffer.alloc(4800));
	expect(mouth.speaking()).toBe(true);
	mouth.clear();
	expect(mouth.speaking()).toBe(false);
});
