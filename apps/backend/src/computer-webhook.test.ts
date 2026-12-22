import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { signed } from "./computer-webhook";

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
