import { expect, test } from "bun:test";
import { liveMessages } from "./chat-view";

const msgs = [
	{ id: "a", metadata: { imported: true } },
	{ id: "b", metadata: {} },
	{ id: "c" },
];

test("keeps the imported copy only when no earlier turns are drawn", () => {
	expect(liveMessages(msgs, false).map((m) => m.id)).toEqual(["a", "b", "c"]);
	expect(liveMessages(msgs, true).map((m) => m.id)).toEqual(["b", "c"]);
});
