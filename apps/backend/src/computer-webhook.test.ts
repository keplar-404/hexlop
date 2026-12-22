import { expect, test } from "bun:test";
import { createHash } from "node:crypto";

// Same URL as test/routes.test.ts: src/db needs one to load; this test makes no query.
process.env.DATABASE_URL =
	process.env.TEST_DATABASE_URL ?? "postgres://u:p@localhost/db";
const { signed } = await import("./computer-webhook");

test("E2B signature: base64 sha256(secret + body), no padding", () => {
	const body = '{"type":"sandbox.lifecycle.paused","sandbox_id":"s1"}';
	const sig = createHash("sha256")
		.update(`k${body}`)
		.digest("base64")
		.replace(/=+$/, "");
	expect(signed("k", body, sig)).toBe(true);
	expect(signed("other", body, sig)).toBe(false);
	expect(signed("k", `${body} `, sig)).toBe(false);
	expect(signed("k", body, "")).toBe(false);
});
