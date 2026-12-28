import { expect, test } from "bun:test";
import { addressed } from "../agent/lib/addressed-agent";
import { canSee, textOf } from "../agent/lib/read-text";

// A text file sent to the model as a file ended the session (real Telegram test, 2026-12-28).
test("only pictures and PDFs go to the model as files", () => {
	for (const type of ["image/png", "image/jpeg", "application/pdf"])
		expect(canSee(type)).toBe(true);
	for (const type of [
		"text/plain",
		"text/csv",
		"image/svg+xml",
		"image/heic",
		"application/zip",
	])
		expect(canSee(type)).toBe(false);
});

test("a text file is read, long ones are cut, anything else is an error", () => {
	expect(textOf(Buffer.from("Total: 318 €"))).toEqual({ text: "Total: 318 €" });
	const long = textOf(Buffer.from("a".repeat(70_000)));
	expect("text" in long && long.text).toContain(
		"[Cut: the first 60000 of 70000",
	);
	expect(textOf(new Uint8Array([0x50, 0x4b, 3, 4, 0xff, 0xfe]))).toHaveProperty(
		"error",
	);
	expect(textOf(new Uint8Array([65, 0, 66]))).toHaveProperty("error");
});

test("a voice note writes the pause after a name as a comma", () => {
	const agents = [
		{ id: "t", title: "Test agent", admin: false, session: null },
	];
	expect(addressed("Test agent, what is 12 plus 30?", agents)?.text).toBe(
		"what is 12 plus 30?",
	);
	expect(addressed("Well, test agent: hi", agents)).toBeNull();
	expect(addressed("Tomorrow, buy milk", agents)).toBeNull();
});
