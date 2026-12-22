// Platform attack suite (security audit 2026-12-21, docs/docs/audits/security-audit-2026-12-21.md).
// Expectations were fixed BEFORE the first run and are not edited after: a FAIL is a finding.
// Run from apps/backend against a running local backend, dev database only:
//   ~/.hx_tok         a signed-in user's bearer token
//   ~/.hx_other.json  {"chat":{"id":"…","eve_session_id":"<another user's session>"}} (read-only use)
//   bun scripts/platform-attack.ts
// IDOR targets are a throwaway chat of a fake user, created and deleted here. Delete both files after.

import { authChecks } from "./platform-auth";
import { browserAndSpamChecks } from "./platform-browser-spam";
import { fixChecks } from "./platform-fixes";
import { idorChecks } from "./platform-idor";
import { inputChecks } from "./platform-input";
import { FAKE, rows, s } from "./platform-kit";

await authChecks();
await idorChecks();
await inputChecks();
await browserAndSpamChecks();
await fixChecks();

await s`delete from chat where user_id = ${FAKE}`;
for (const r of rows)
	console.log(
		`${r.ok ? "PASS" : "FAIL"} | ${r.area} | ${r.name} | expected: ${r.expect} | got: ${r.got}`,
	);
console.log(`\n${rows.filter((r) => r.ok).length}/${rows.length} passed`);
