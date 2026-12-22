// Billing attack suite: tries to break the billing endpoints of a running local backend (sandbox keys only).
// Run from apps/backend: put a signed-in user's bearer token in ~/.hx_tok, then
//   bun scripts/billing-attack.ts https://<your-tunnel>
// Credit effects use a throwaway user id (deleted after); prints no secrets. Delete ~/.hx_tok afterwards.

import { authAndInput } from "./billing-auth";
import { results, s, victim } from "./billing-kit";
import { corsSpamForgery } from "./billing-outside";
import { signedEvents } from "./billing-signed";

await authAndInput();
await corsSpamForgery();
await signedEvents();

// Cleanup the throwaway user.
for (const t of [
	"billing_payment",
	"billing_subscription",
	"credit_ledger",
	"user_credit",
])
	await s.query(`delete from ${t} where user_id = $1`, [victim]);

for (const [n, ok, info] of results)
	console.log(
		`${ok ? "PASS" : "FAIL"}  ${n}${!ok && info ? `  (${info})` : ""}`,
	);
console.log(`\n${results.filter((r) => r[1]).length}/${results.length} passed`);
