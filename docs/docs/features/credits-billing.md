# Credits, plans and billing

Status: **Implemented** (2026-12-15). Real payments are not built yet: upgrade and pack buttons say "Coming soon", or, with the test payments module (PROJECT.md item 32, `K4_TEST_PAYMENTS=1`), add credits with one click and no money.

## Model

- 1 credit = $0.001 of real cost × markup. Chat 1.25×, media 1.5×, prompt-bar voice typing 1×.
- Plans (`PLANS` in `packages/shared/src/credits.ts`): Basic free 1,000/mo, Standard $20 25,000/mo, Premium $50 70,000/mo. Pack: 10,000 credits for $10 (`PACK`).
- `user_credit` row per user: `plan`, `monthly` (this period's plan credits, spent first), `extra` (bought, never expire, may dip below 0), `period_end`, `computer_paid_until`. Made on first read; refilled on read once `period_end` passes (no cron).
- `credit_ledger`: one row per change; the id is the idempotency key, so a retried charge changes nothing.
- Out of credits (`left <= 0`): `OutOfCredits` blocks chat turns and the computer; the backend returns it as 402 from any route.

## What costs what

| Use | Price source | Where charged |
|---|---|---|
| Chat tokens | `price` on each built-in model in `models.ts` (required); own-key (`byok:`) and free models cost 0 | `apps/ai-agent/agent/hooks/credits.ts`, one charge per turn |
| Computer | 10 credits/min (E2B 4 vCPU/8 GB ≈ $0.33/h), always charged | `prepayComputer` in `userDesktop`, `terminalComputer`, terminal keep-alive; the ledger note names the caller and server host |
| Image, speech, music, transcribe, video | `price` on each `mediaModels` entry (per image, character, second, song; video per second by resolution) | `holdMedia` in `apps/ai-agent/agent/lib/media.ts`: holds the cost first (refused if not there), pays after the call works, frees on failure; video once per job id |
| Vision (`view_file`), visual replay | OpenRouter's real `usage.cost` | same |
| Voice typing | Whisper cost price | `apps/backend/src/transcribe.ts` |

Add a built-in model: one entry with its `price` in `models.ts` (`models` or `mediaModels`).

## API

`GET /api/me/usage` → plan, monthly, extra, left, grant, periodEnd, `spent` (per kind this period, plus `today` = last 24 h), `purchases` (every positive ledger row, newest first), plans, pack.

## Web (`apps/web/src/features/credits/`)

- `usage.ts`: one cached read shared by every view; refetched only when shown and over a minute old.
- User card: plan badge, a ring that fills as plan credits are used, and a quick-glance popover (two-row dot meter, per-kind block meters, refill date, "See all").
- Settings > Plan & usage: usage card (orange = earlier this period, white = last 24 hours), Extra credits bar (only after a purchase; credits and dollars used/left), plan cards (Premium has the `.orbit-border` light in `globals.css`), pack, scrollable purchase history.
- Computer panel: shows the 402 message with "See plans".
- Designs: `docs/design/credits-settings.png`, `docs/design/credits-popover.png`.

## Known gaps

- No payments (Whop later); purchases only appear once they write positive ledger rows.
- An image model picked outside `mediaModels` pays the dearest listed image price.
- The live view may wake a paused computer without a K4 connect (unbilled); a crash mid-turn drops that turn's chat charge.

## Remove

Delete `packages/shared/src/credits.ts`, `apps/ai-agent/agent/hooks/credits.ts`, `apps/backend/src/credits.ts`, `apps/web/src/features/credits/` and their calls.

## Holds (reserve, then settle) — 2026-12-16

Work whose cost isn't known yet reserves credits first, as LibreChat and LiteLLM do.

- `reserve(db, user, owner, id, want)`: one statement locks the user's `user_credit` row, frees expired holds, and grants up to `want` from `monthly + extra − held`. It's idempotent on `id`, so a retried call returns the first result. It uses PostgreSQL 18's `RETURNING old/new`.
- `settle(db, user, owner, key, cost, reason)`: deletes the owner's holds and charges `cost` once (ledger key). Cost 0 only frees.
- Chat (`agent/hooks/credits.ts`): `turn.started` holds 50 credits. Another 50 is held when the turn has spent its hold; none left stops the next model call. `turn.settled` and `session.ended` settle. Turn state is eve `defineState`. A paused turn keeps its hold.
- Media: `holdMedia` around each call.
- Computer: `prepayComputer` refuses when `available` ≤ 0.
- Voice typing (backend) still charges after the call with no check; its daily limit caps it at about 6 credits.
- Holds expire after 2 h; the next `reserve` for that user frees them.
- A failed end-of-turn settle retries 3 times (eve never retries hooks). If it still fails, the charge is kept in turn state, and the next turn pays it first or fails before its first model call. The same ledger key means it's paid once.
- `settle` and `reserve` throw on a NaN or infinite amount. Media with a bad real cost pays its held estimate.
- `user_credit.held` has no repair job: only `reserve` and `settle` change it, each in one atomic statement. The check script asserts it matches `credit_hold`.
- Check: `cd apps/ai-agent && bun --env-file=.env scripts/check-credit-holds.ts` (uses a throwaway user, deleted after).
- Web: the credits badge refetches 1.5 s after any chat turn ends (`refreshUsage` in `features/credits/usage.ts`, called from the busy → idle effect in `chat.tsx`). The computer panel's out-of-credits card has "Try again" and its label reads "Off", so a top-up doesn't need a page reload.
- Outage test: `apps/ai-agent/agent/hooks/credits.test.ts` (settle retries, carry-over, and blocking the next turn).
