import { expect, test } from "bun:test";
import { startOrder } from "./split-turn";

type Events = Parameters<typeof startOrder>[0];
const ev = (type: string, data: object) => ({ type, data }) as Events[number];

test("startOrder scans only new events, and restarts on another list", () => {
	const a = [
		ev("content.delta", { partId: "p1" }),
		ev("call.requested", { callId: "c1" }),
	];
	const first = startOrder(a);
	expect([...first]).toEqual([
		["p1", 0],
		["c1", 1],
	]);
	// Streaming: the same list grows (a new array with the same events in front).
	const grown = [
		...a,
		ev("content.delta", { partId: "p1" }),
		ev("content.delta", { partId: "p2" }),
	];
	const next = startOrder(grown);
	expect([...next]).toEqual([
		["p1", 0],
		["c1", 1],
		["p2", 2],
	]);
	expect(next).not.toBe(first);
	// Another chat: starts over.
	const other = [ev("call.input", { callId: "x" })];
	expect([...startOrder(other)]).toEqual([["x", 0]]);
});
