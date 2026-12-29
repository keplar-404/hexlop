import { expect, test } from "bun:test";
import { brokenBy } from "../agent/lib/voice/live-socket";

test("an error on an open live line hands the call to the other voice", () => {
	expect(brokenBy({ type: "error", error: { message: "bad" } })).toBe("bad");
	expect(brokenBy({ type: "error" })).toBeTruthy();
	expect(
		brokenBy({ type: "response.done", response: { status: "failed" } }),
	).toBeTruthy();
});

test("a cut off answer and a doubled request don't", () => {
	for (const status of ["completed", "cancelled"])
		expect(
			brokenBy({ type: "response.done", response: { status } }),
		).toBeUndefined();
	const code = "conversation_already_has_active_response";
	expect(brokenBy({ type: "error", error: { code } })).toBeUndefined();
});
