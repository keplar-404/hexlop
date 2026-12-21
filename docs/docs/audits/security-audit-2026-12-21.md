# Security audit, 2026-12-21

Whole platform: backend API, agent, web app, billing, cloud computer, storage, dependencies.
Method: code review of every route and every server-side fetch, plus live attacks on a local
backend with a real signed-in user (dev database, Whop sandbox).

**How the tests were run.** Expected results were written before each suite's first run and were
not changed afterwards. A failure is reported as a finding, not fixed in the test. (An earlier
billing round did change one expected value after a failure; that is not repeated here.)
Suites: `apps/backend/scripts/platform-attack.ts` (59 checks), `apps/backend/scripts/billing-attack.ts`
(31 checks). IDOR attacks target a throwaway chat of a fake user, never a real user's data.

Each finding says how it was found: **Tested** (live attack) or **Code** (read in code, not attacked live).

## Status after fixes (same day)

| # | Fix | Verified by |
|---|---|---|
| H1 | Risky app verbs (send, delete, pay…, routines' `needsUser` list) and `web_fetch` URLs over 300 characters of path+query always ask the user, in every mode (`apps/ai-agent/agent/agent.ts`, `lib/exfil.ts`). | `apps/ai-agent/test/exfil.test.ts` (passed first run). Not run against a live model. |
| H2 | `undici` forced to 8.14.1 (root `overrides`); `bun audit fix`. 48 → 26 advisories; the rest are in `tar`/`minimatch` (E2B SDK, only for untrusted archives/patterns, not used) and dev tools (`esbuild`). | `bun audit`; `publicFetch` smoke test (public site loads; localhost, `127.0.0.1.nip.io`, 169.254.169.254 refused); `test/providers.test.ts` 4/4. |
| M1 | 2 GB uploads per user per day (counted in MB). | Live: 20 × 100 MB accepted, the 21st refused (429). |
| M2 | At most 500 chats per user (routine-run chats not counted). | Live: with 500 chats, the next create gets 409. |
| M3 | One computer boot per user at a time (30 s lock; others wait and reuse it). | Code only (a live burst costs E2B money). |
| L1 | JSON bodies with a real NUL character get 400 (parse-based, not a text match). | Live: 400 (was 500); 5 parse cases. |
| L2 | A session id another user owns can't be attached: 404. | Live: 404 (was 500). |
| L3 | The backend's model-list check uses the shared `publicFetch` (`packages/shared/src/public-fetch.ts`). | Same smoke test as H2. |
| L4 | Shared voice limit 60 → 300/min (per-user limits unchanged). | Code. |
| L5 | Full nonce CSP: a fresh nonce per request in `apps/web/src/proxy.ts`, `script-src 'self' 'nonce-…'` (no `'unsafe-inline'`, no `'strict-dynamic'`); pages render per request (`app/layout.tsx` reads the nonce); the theme script and visual replay frames carry it. `next.config.ts` keeps `frame-ancestors`, `object-src`, `base-uri` for every response. | Browser: 0 violations on /, /login, /terms, /dashboard/chat; every `<script>` carries the nonce; injected `<img onerror>` and an injected `<script>` both blocked; a replay frame runs with the nonce and is blocked without it. `replay.test.ts` 5/5. A first try with `'strict-dynamic'` let the injected `<script>` run, so it was removed. |
| — | `DELETE /api/files` sends only the cleaned file name to the computer (`%2F` can't reach another path). | Code. |

Re-run notes: in the second platform run the new fix checks ran right after the spam test and only saw 429; they were re-run after a one-minute wait (results above) and the saved suite now waits. A static "no chat cap" line that always failed was removed from the saved suite; the live 500-chat check replaces it. Billing suite: 31/31 unchanged.

## Findings

| # | Severity | Finding | How found | Where | Fix |
|---|---|---|---|---|---|
| H1 | High | **Prompt injection can leak a user's data in Full mode.** In Full mode the agent can read connected apps (Gmail, Drive…) and call `web_fetch` with no approval. A web page or email the agent reads can tell it to read private data and open `https://attacker/?d=<data>`. Ask (the default) and Plan are not affected. | Code | `apps/ai-agent/agent/agent.ts` (`approval`) | Always ask before risky app verbs (send, delete, pay; reuse `needsUser` from routines) even in Full; refuse `web_fetch` URLs with long query strings after an app read in the same turn; warn when switching to Full. |
| H2 | High | **Known vulnerabilities in dependencies.** `bun audit`: 48 (1 critical, 30 high). Runtime-relevant: `undici` 7.29/8.12/8.13 (TLS validation bypass, DoS; used by the agent's `publicFetch` and `just-bash`). The critical one (`cross-spawn`, Windows) is only in the `shadcn` CLI (dev tool), as are `esbuild`, `minimatch`, `tar`. | Tested (`bun audit`) | lockfile | `bun audit fix`, then re-test; pin `undici` ≥ 7.30.1 / latest 8.x. |
| M1 | Medium | **No storage quota per user.** Uploads are up to 100 MB each, 60 writes/min, no total cap: one account can push several GB a minute into R2 (cost, abuse as free hosting). | Code | `apps/backend/src/files.ts` | Per-user total (e.g. 5 GB, tracked on upload) and a per-day upload cap. |
| M2 | Medium | **No cap on chats per user.** `POST /api/chats` has no count limit (~86,000/day at the write limit). The chat list runs a sub-query per chat, so it slows down and loads the database. | Tested (FAIL) | `apps/backend/src/chats.ts` | A count check on create (e.g. 500), like `MAX_GROUPS`. |
| M3 | Medium | **A burst of first "start computer" calls can boot several E2B computers at once.** The database keeps one per user and the extras are killed, but each boots first: cost, and it can use up the E2B account's concurrent-sandbox limit for everyone. | Code (not attacked: costs real money) | `packages/shared/src/computer.ts` (`create`) | A per-user lock (advisory lock or a "starting" row) before `Sandbox.create`. |
| L1 | Low | **A NUL byte in any text field returns 500.** Postgres refuses `\0`; the error isn't caught. No data harm; noisy errors. | Tested (FAIL) | all text inputs | Strip or refuse `\u0000` in the shared zod strings. |
| L2 | Low | **Binding another user's session id to your own chat returns 500**, not 404. No data leaks (reads filter by owner, tested), but the error tells an attacker the id exists. Session ids are random, so guessing one is impractical. | Tested | `apps/backend/src/chats.ts` (PATCH) | Check the session's owner before saving it; answer 404. |
| L3 | Low | **Backend can be pointed at an internal address through a BYOK base URL.** The model-list check uses plain `fetch`; the URL check is by name only, so a domain that resolves to a private IP passes. https-only and read-only, so the impact is small. The agent side already uses `publicFetch` (blocks this). | Code | `packages/shared/src/live-models.ts` | Use the same `publicFetch` (move it to shared). |
| L4 | Low | **Voice typing has one shared limit of 60 calls/min for everyone**, so two busy users can lock others out. | Code | `apps/backend/src/transcribe.ts` | Keep per-user limits; raise or drop the global one. |
| L5 | Low | **No script-limiting Content-Security-Policy.** Only `frame-ancestors 'none'` is set. XSS through the chat was tested safe (below); a CSP is a second layer. | Tested | `apps/web/next.config.ts` | Add `script-src 'self'` (with Next's nonce). |
| — | Open (known) | `DELETE /api/files` with `%2F` in the key (own computer only). Already in settled-findings "Still open". | — | `apps/backend/src/files.ts` | As listed there. |

## What held (tested)

- **Authentication, all 34 protected routes:** no token, a tampered token, and an `alg: none` token are all refused (401). Tokens are EdDSA with issuer, audience, expiry and subject required.
- **IDOR (another user's data):** reading, renaming, deleting, clearing a chat, uploading into it, downloading or listing its files, and `../` in file keys are all refused. A borrowed session id returns no events.
- **Injection:** SQL injection in a title and a search query is stored literally; the table is intact. Prototype pollution and mass assignment (`admin`, `userId`, `id` in the body) are ignored. 5,000-deep JSON, malformed JSON and 70 KB bodies are refused.
- **XSS in the chat:** 9 payloads through the markdown renderer (`javascript:`/`data:` links, `<script>`, `onerror`, `<iframe>`) produced no executable HTML.
- **Browser attacks:** no CORS access for other sites; the terminal WebSocket refuses other origins (cross-site WebSocket hijacking); clickjacking blocked (`frame-ancestors 'none'`).
- **Spam:** 70 chat creations at once, 46 created, 24 refused (60 writes/min); 260 reads, 28 refused (240/min).
- **Secrets:** no key or secret from the three `.env` files is in the browser bundle (only the three public URLs).
- **Uploads:** `.exe` and files over 100 MB refused; skill zips stop at 10 MB unpacked and refuse `..` and hidden paths.
- **Billing:** 31 checks (forged, tampered, replayed and duplicate webhooks; underpayment; chargebacks), plus real sandbox purchases and refunds.

## What held (code review)

- **The agent's `web_fetch`** blocks private and loopback addresses, re-checks redirects, and checks the address actually connected to (DNS rebinding).
- **MCP servers** must be https and can't be IP addresses or localhost; Composio, not your server, connects to them.
- **BYOK keys** are encrypted per user and per key; custom endpoints must be public https; the agent pins the address it checked.
- **Chat channel:** token verified, session owner checked from `agent_event`, 60 messages/min; every client-sent chat id is checked against the user before use.
- **Composio event webhook:** signature and age checked before any database read; 20 runs/hour per routine, 50/day per user, one at a time.
- **Cloud computer:** per-user only, credits prepaid, 1-hour terminal cap, stream token valid 15 minutes.
- **Default chat mode is Ask:** app actions, computer steps and file writes wait for approval.

## Not covered

- **The chat channel live:** the agent server wasn't running, so it was reviewed in code only.
- **Brute force on login:** handled by Neon Auth, outside this code; not tested.
- **Network-level DDoS:** belongs to hosting (Cloudflare or Vercel); not tested.
- **Model distillation (mass scraping of answers):** limited by 60 messages/min and credits; not specifically tested.
- **A real chargeback, and a real 30-day renewal or failed renewal.**
- **Multiple server copies:** some limits are in memory per copy (settled #7).
