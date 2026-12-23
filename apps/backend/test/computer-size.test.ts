// A size change closes every desktop, so it's refused while an agent works, or when that can't be read.
import { expect, test } from "bun:test";
import { moveBlocked } from "@repo/shared/computer-usage";

test("a size change waits for working agents and never guesses", () => {
	const on = (state: "working" | "idle" | "waiting", seen = true) =>
		moveBlocked({ seen, agents: [{ state }] })?.status;
	expect(on("working")).toBe(409);
	expect(on("idle")).toBeUndefined();
	expect(on("waiting")).toBeUndefined();
	expect(moveBlocked({ seen: false, agents: [] })?.status).toBe(503);
});
