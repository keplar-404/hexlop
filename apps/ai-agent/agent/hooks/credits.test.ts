// Billing outage: a failed end-of-turn settle retries, carries over to the next turn, and pays once.
import { beforeEach, expect, mock, test } from "bun:test";

let state: Record<string, unknown> = {};
let failures = 0;
let cost = 7;
let balance = 0;
const paid: string[] = [];

mock.module("eve/hooks", () => ({ defineHook: (h: unknown) => h }));
mock.module("eve/events", () => ({
	call: (_v: unknown, id: string) => ({ name: id, input: {} }),
}));
mock.module("../lib/db", () => ({ db: () => ({}) }));
mock.module("../lib/credits", () => ({
	CHUNK: 50,
	holdOwner: (s: string, t: string) => `chat:${s}:${t}`,
	payerOf: () => "u1",
	toolCredits: (name: string) => (name === "web_search" ? 10 : 0),
	turnCredits: {
		get: () => state,
		update: (f: (s: typeof state) => typeof state) => {
			state = f(state);
		},
	},
}));
mock.module("@repo/shared/credit-prices", () => ({ tokenCredits: () => cost }));
mock.module("@repo/shared/credit-holds", () => ({
	reserve: async (...a: unknown[]) => {
		const got = Math.min(a[4] as number, balance);
		balance -= got;
		return got;
	},
	settle: async (_db: unknown, _u: string, _o: string, key: string) => {
		if (failures-- > 0) throw new Error("db down");
		paid.push(key);
	},
}));
// Skip the real backoff waits.
globalThis.setTimeout = ((f: () => void) => {
	f();
	return 0;
}) as unknown as typeof setTimeout;

const { default: hook } = await import("./credits");
const on = (hook as { events: Record<string, (...a: unknown[]) => unknown> })
	.events;
const ctx = (turn: string) => ({
	session: { id: "s", auth: { current: null, initiator: null } },
	turn: { id: turn },
});
const runTurn = async (turn: string) => {
	await on["turn.started"]({}, ctx(turn));
	await on["usage.recorded"]({ data: { kind: "model", usage: {} } }, ctx(turn));
	await on["turn.settled"]({}, ctx(turn));
};

beforeEach(() => {
	state = {};
	failures = 0;
	cost = 7;
	balance = 1000;
	paid.length = 0;
});

test("settle succeeds after 2 failures, within the 3 tries", async () => {
	failures = 2;
	await runTurn("t1");
	expect(paid).toEqual(["chat:s:t1"]);
	expect(state.due).toBeNull();
});

test("3 failures: charge carries over and the next turn pays it first", async () => {
	failures = 3;
	await runTurn("t1");
	expect(paid).toEqual([]);
	expect(state.due).toEqual({ payer: "u1", owner: "chat:s:t1", spent: 7 });
	await runTurn("t2");
	expect(paid).toEqual(["chat:s:t1", "chat:s:t2"]);
	expect(state.due).toBeNull();
});

test("still down at the next turn: it fails before any model call", async () => {
	failures = 6;
	await runTurn("t1").catch(() => {});
	await expect(on["turn.started"]({}, ctx("t2"))).rejects.toThrow(
		"Billing is unavailable",
	);
	expect(paid).toEqual([]);
	expect((state.due as { owner: string }).owner).toBe("chat:s:t1");
});

test("a web search adds its credits to the turn's bill", async () => {
	await on["turn.started"]({}, ctx("t1"));
	await on["usage.recorded"]({ data: { kind: "model", usage: {} } }, ctx("t1"));
	await on["call.started"](
		{ data: { callId: "web_search" } },
		{ ...ctx("t1"), view: {} },
	);
	await on["call.started"](
		{ data: { callId: "bash" } },
		{ ...ctx("t1"), view: {} },
	);
	expect(state.spent).toBe(17);
});

test("a call dearer than its hold is covered in full, and the turn stops once the balance is spent", async () => {
	const step = () =>
		on["usage.recorded"]({ data: { kind: "model", usage: {} } }, ctx("t1"));
	cost = 300;
	balance = 700;
	await on["turn.started"]({}, ctx("t1"));
	await step();
	expect(state).toMatchObject({ spent: 300, held: 350, out: false });
	await step();
	expect(state).toMatchObject({ spent: 600, held: 650, out: false });
	// Only 50 credits were left for a call that cost 300.
	await step();
	expect(state).toMatchObject({ spent: 900, held: 700, out: true });
});
