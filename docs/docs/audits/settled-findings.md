# Settled findings (do not re-report)

Read this before any code review or audit. Each item below was raised before and is either **by design** or **fixed**. Report it again only if the code it names has changed so the reason no longer holds.

Last checked against code: 2026-12-12.

| # | Looks like | Status | Why it is fine | Where |
|---|---|---|---|---|
| 1 | `sessionOwner` returns `null` and the request is allowed | By design | `null` = brand-new session (no events yet); the fallback reads the owner from eve's stream (`delivery.admitted`). Lookup errors fail closed. The owner comes from `agent_event`, never from `chat`, because a browser could save someone else's session id there. | `apps/ai-agent/agent/channels/eve.ts`, `lib/owner.ts` |
| 2 | Agent rate limit runs in parallel with the owner check (forbidden POSTs still count) | By design | Speed: one round trip instead of two. | `channels/eve.ts` |
| 3 | `r2ToComputer` writes `$HOME/$d/$n` without checking `..` | Safe today | `folder` is always a constant (`Uploads`/`Media`); `download_file` names go through `cleanFileName`. Only gap: `toComputer` passes media names as given (open, minor). | `apps/ai-agent/agent/lib/files.ts` |
| 4 | `viewLink` signs a 7-day link | By design | eve resends `fileUrl` on every later model call, so it must outlive the session. | `lib/files.ts` |
| 5 | "7-day link signed as 14 days, rejected by SigV4" | **Fixed** | `presignDownload` caps at `MAX_PRESIGN_SECONDS`; tested in `r2.test.ts`. | `packages/shared/src/r2.ts` |
| 6 | One cookie jar shared by all agents of a user | By design | A login made by one agent reaches every agent of the same user. Per user computer, never across users. | `apps/ai-agent/agent/lib/browser.ts` |
| 7 | Admin-tool and agent-tool rate limits are in memory | By design | No Neon write per call, so a looping model can't cost DB writes. Per instance only. | `tools/*_agent.ts` |
| 8 | `create_agent` check-then-insert race | Known, accepted | Marked `shortcut` in code. | `tools/create_agent.ts` |
| 9 | VNC password in the live-view URL (now in the #fragment, 2026-12-22), no paid-model spend limit, few route tests, in-memory caches per instance | Known limits | Listed in `PROJECT.md` section 3. | `PROJECT.md` |
| 10 | Group members run as helpers of the group chat, not as their own sessions | By design | Reuses the chat UI, cache, right panel and helper rows. Members keep a group memory through `taskId`; member-to-member messages are relayed by the Admin. The helper's memory tools write to the group chat's memory, not the member's. | `apps/ai-agent/agent/instructions/group.ts` |
| 11 | A group host is told its name is the chat title (`instructions/chat.ts`) | By design, overridden | `instructions/group.ts` says the host is "Admin" and to ignore that line, so `chat.ts` stays untouched. | `apps/ai-agent/agent/instructions/group.ts` |
| 12 | Deleting a group or member chat from Recent leaves `user_group`/`user_group_member` rows (hidden group still counted toward `MAX_GROUPS`) | **Fixed** | The chat delete route drops the group rows in the same transaction. | `apps/backend/src/chats.ts` |
| 13 | Two members with the same name share one helper | **Fixed** (create/edit) | `groups.ts` refuses duplicate names. Renaming a member later to a duplicate or new name is accepted: it starts a new helper. | `apps/backend/src/groups.ts` |
| 14 | A hand-off denied for lack of a helper slot still counts in the group caps | **Fixed** | `agent.ts` takes the slot first, then `groupGate`; a group denial frees the slot. | `apps/ai-agent/agent/agent.ts` |
| 15 | A routine-run chat can be added as a group member | **Fixed** | `ownAgents` excludes routine runs. | `apps/backend/src/groups.ts` |
| 16 | Visual replay HTML runs model-written scripts | By design, contained | Sandboxed `srcdoc` iframe (no `allow-same-origin`), no-network CSP placed first, scripts only on desktop Chromium (own process, tested) behind an 8 s watchdog; other browsers get `script-src 'none'`. `.html` is never signed inline. | `packages/shared/src/replay.ts`, `apps/web/src/components/chat/replay-card.tsx`, `apps/backend/src/files.ts` |
| 17 | A routine run that saved drafts ends `ok` instead of `needs_you` | **Fixed** | The settle hook decided from the 60 s cached run; it now keeps `needs_you` inside the update (`case when status = 'running'`). Browser-tested 2026-12-09. | `apps/ai-agent/agent/hooks/routine-runs.ts` |
| 18 | Approving a draft whose action fails leaves the run `ok` ("Nothing waiting") | **Fixed** | The run is settled only after the action succeeds; a failed action sets the run `failed` with the error. Browser-tested 2026-12-09. | `apps/backend/src/routines.ts` |
| 19 | Routine runs use the computer and browser without approval | By design | Schedule and test runs are Full mode; only Composio app actions are gated (`routineGate`). | `apps/ai-agent/agent/lib/routine.ts` |
| 20 | `needsUser` lets CREATE/UPDATE/UPLOAD app actions run unattended | By design | The gate is a list of risky verbs (send, delete, pay…), not an allow-list of reads. | `packages/shared/src/routines.ts` |
| 21 | Saving in the Edit routine panel re-zones the routine to the browser's timezone | By design | The edit panel always sends the current browser timezone. | `apps/web/src/features/routines/edit-panel.tsx` |
| 22 | The routine review shows the agent's `preview`, not the action's tool/arguments | By design | Approve runs the stored action; the preview is what the user reviews. | `apps/web/src/features/routines/routine-page.tsx`, `apps/backend/src/routines.ts` |
| 23 | The agent's `routine` tool has no approval card in Ask mode | By design | Not in `WRITE_TOOLS`; the tool description tells the model to confirm time and repeat first. | `apps/ai-agent/agent/agent.ts`, `tools/routine.ts` |
| 24 | A run that fails to start stays "Running" | **Fixed** (schedule, agent) | `startRun` marks it `failed`. Browser "Run test" has its own path and can still stick. | `apps/ai-agent/agent/lib/start-run.ts` |
| 25 | Saving an avatar you already have is refused at the 30-avatar cap | **Fixed** | `save` checks for the same content id first and returns it as a no-op; only a new shape counts against the cap. API-tested 2026-12-12. | `apps/backend/src/avatars.ts` |
| 26 | Deleting a custom avatar leaves `u:<id>` refs on chats | **Fixed** | The delete also sets `chat.avatar = null` for the user's chats using it, in one transaction; they show their default face. API-tested 2026-12-12. | `apps/backend/src/avatars.ts` |
| 27 | Sidebar "needs you" count reads only the chat's current `eve_session_id` | By design | Approvals in older, replaced sessions can't be answered any more. As of 2026-12-12 no stored approval belongs to a helper session (checked in Neon), so none are missed. Recheck if helpers start asking for approval in their own session. | `apps/backend/src/chats.ts` |
| 28 | Avatar SVGs from users or the model | Safe | 2 KB cap before `validateAvatar`, generated replies must pass the same validator, chats may use only gallery shapes or the user's own (`ownsAvatar`), and lists draw them as `<img>` (no script). | `packages/shared/src/avatar.ts`, `apps/backend/src/avatars.ts`, `apps/web/src/components/bot-avatar.tsx` |
| 29 | No per-user spend limit for paid chat models | **Fixed** | Credit holds (item 31 in PROJECT.md): each turn reserves from the user's one balance, and the model call throws `OutOfCredits` when none is left. The `sessionUsage` limit is only a per-chat approval prompt. | `packages/shared/src/credits.ts`, `apps/ai-agent/agent/agent.ts` |
| 30 | Admin `delete_agent` left the agent in groups' member lists | Fixed | Its batch now deletes the `user_group_member` rows too, like `DELETE /api/chats/:id`. Reads inner-join `chat`, so the old rows were hidden, not shown. `apps/ai-agent/agent/tools/delete_agent.ts` |
| 31 | In-chat media links live 1-2 hours, not 5-10 minutes | By design | Inline media (images, video, audio shown in the chat) is signed in 1-hour windows with `max-age=3600`, so the browser cache keeps it instead of re-reading R2 every 5 minutes. Owner-checked like every link; download links stay 5 minutes; HTML is never served inline. `apps/backend/src/files.ts`, `components/chat/file-card.tsx` |
| 32 | Panel shortcuts Ctrl+D/P/O clashed with the browser (bookmark, print, open file) and did nothing while the panel was closed | Fixed | Now Ctrl+Alt+B/D/F/R and Ctrl+`, handled in `dashboard-shell.tsx` (always mounted); the left sidebar's Ctrl+B ignores Alt. |
| 33 | Billing: a webhook could be forged, replayed or tampered with | Safe | Whop's `unwrapWebhook` checks the signature and a 5-minute timestamp window; changed bodies, wrong secrets and replays are refused. Attack-tested 2026-12-21 (`apps/backend/scripts/billing-attack.ts`, 31 cases). | `apps/backend/src/billing/providers/whop.ts` |
| 34 | Billing: the same payment, refund or chargeback delivered many times | Safe | Every change is keyed by the provider's id (`billing_payment`, ledger ids); 20 parallel deliveries add credits once. | `packages/shared/src/billing.ts` |
| 35 | Billing: a cheaper payment (promo code) for a pack or plan | **Fixed** | Payments under 95% of the price are recorded as `underpaid` and grant nothing (5% slack for currency conversion). Change this if you run promo codes. | `packages/shared/src/billing.ts` |
| 36 | Billing: a chargeback on a pack kept pack credits by draining plan credits first | **Fixed** | Clawbacks come out of the bucket the payment filled: packs from bought credits (may go negative), plans from plan credits. | `packages/shared/src/billing.ts` |
| 37 | Billing: immediate prorated upgrades | By design, limited | Whop answers `variant_change_disabled` for prorated charges on this account; the upgrade is then scheduled for the renewal, never switched for free. | `apps/backend/src/billing/routes.ts` |
| 38 | Billing: two checkouts paid at once make two subscriptions | **Fixed** | A second active subscription ends the other one at the provider; its payment stays for a manual refund. | `packages/shared/src/billing.ts` |
| 39 | Full mode lets a prompt-injected agent send, delete or leak data | **Fixed** | Risky app verbs and long `web_fetch` URLs always ask the user, in every mode. Tested in `test/exfil.test.ts`. | `apps/ai-agent/agent/agent.ts`, `lib/exfil.ts` |
| 40 | No storage, chat or computer-boot limits per user | **Fixed** | 2 GB uploads/day, 500 chats, one boot at a time. Live-tested 2026-12-21 except the boot lock. | `apps/backend/src/files.ts`, `chats.ts`, `packages/shared/src/computer.ts` |
| 41 | Backend SSRF through a BYOK base URL; NUL bytes → 500; another user's session id → 500 | **Fixed** | Shared `publicFetch`; NUL refused with 400; foreign sessions 404. | `packages/shared/src/public-fetch.ts`, `apps/backend/src/index.ts`, `chats.ts` |
| 42 | Remaining `bun audit` advisories (`tar`, `minimatch`, `esbuild`) | Accepted | E2B SDK paths for untrusted archives/patterns are not used; `esbuild` is dev-only. `undici` is forced to a fixed version. | root `package.json` |
| 43 | Every page renders per request (no static pages) | By design | The root layout reads the CSP nonce, so Next.js can stamp it on its scripts; a static page would carry no nonce and be blocked. | `apps/web/src/app/layout.tsx`, `src/proxy.ts` |
| 44 | Live view auto-resumes a paused computer without a credit hold | **Fixed** 2026-12-22 | New computers are made with `autoResume: false`; every wake goes through `userDesktop` (`prepayComputer`). The panel checks status each minute and shows "Off" when the idle timer pauses it. Computers made before keep `autoResume` until recreated; their runs are still billed by the E2B webhook. | `packages/shared/src/computer.ts`, `apps/web/src/components/computer-panel.tsx` |
| 45 | "Images blocked in replies" | **Fixed / by design** 2026-12-22 | Streamdown 2.7.1 allows every https image. Only computer paths and `data:` images are blocked; the agent is told to `share_file` those. | `apps/ai-agent/agent/instructions.md` |
| 46 | `startOrder` rescans every event on each render | **Fixed** 2026-12-22 | Scans only new events while the list grows. | `apps/web/src/components/chat/split-turn.ts` |

## Still open (minor)

- `decodeURIComponent` on a malformed file id can throw (agent `viewLink`, backend `last()` in `apps/backend/src/files.ts`).
- `viewLink` with a missing `fileId` object: `headFile` throws instead of returning "No such file.".
- `r2ToComputer` / `fromComputer`: a thrown `onComputer` skips the temp-object cleanup.

## Adding to this file

When a review finding turns out to be by design or gets fixed, add a row here with the reason and the file, in the same change.
