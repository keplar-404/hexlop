# Credits, plans and billing

Status: **Implemented** (2026-12-15). Payments are not built yet: upgrade and pack buttons say "Coming soon".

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
| Computer | 10 credits/min (E2B 4 vCPU/8 GB ≈ $0.33/h), always charged | `prepayComputer` in `userDesktop`, `terminalComputer`, terminal keep-alive |
| Image, speech, music, transcribe, video | `price` on each `mediaModels` entry (per image, character, second, song; video per second by resolution) | `payMedia` in `apps/ai-agent/agent/lib/media.ts`, after the call works; video once per job id |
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
