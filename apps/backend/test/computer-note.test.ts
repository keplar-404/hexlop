import { expect, test } from "bun:test";

process.env.DATABASE_URL ??= "postgres://u:p@localhost/none";
process.env.PROVIDER_KEY_SECRET ??= Buffer.alloc(32, 7).toString("base64");
const { openNote, sealNote } = await import("../src/computer-note");
const { encryptKey } = await import("@repo/shared/provider-keys");

const facts = {
	at: 1,
	sandboxId: "sbx-secret",
	moving: false,
	base: { plan: "premium", left: 5, size: "2x4", made: true },
} as const;

test("a note opens only for the user it was made for", () => {
	const note = sealNote("a", facts);
	expect(openNote("a", note)).toEqual(facts);
	expect(openNote("b", note)).toBeUndefined();
});

test("a changed, made-up or missing note is ignored, and a model key isn't a note", () => {
	const raw = Buffer.from(sealNote("a", facts).slice(3), "base64");
	expect(raw.includes("sbx-secret")).toBe(false);
	raw[40] ^= 1;
	expect(openNote("a", `v1:${raw.toString("base64")}`)).toBeUndefined();
	expect(openNote("a", "hello")).toBeUndefined();
	expect(openNote("a")).toBeUndefined();
	const key = encryptKey("a", "openai", JSON.stringify(facts));
	expect(openNote("a", key)).toBeUndefined();
});
