import { expect, test } from "bun:test";
import { payFor } from "../agent/lib/media-pay";

// No database here: the own-key way must never ask for credits or a daily limit, or this throws.
test("a saved OpenRouter key pays: no credits, no daily limit", async () => {
	const limit = { kind: "speech", amount: 1e9 } as const;
	const paid = await payFor("u", 1e6, limit, async () => "their-key");
	if ("error" in paid) throw new Error(paid.error);
	expect(paid.key).toBe("their-key");
	await paid.pay(1e6, "x");
	await paid.free();
});
