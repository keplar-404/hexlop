# Credits, plans and billing

Status: **Implemented** (2026-12-15). Payments run through Whop, in its sandbox so far (see Payments below). Without Whop's keys the buttons say "Coming soon", or, with the test payments module (PROJECT.md item 32, `HEXLOP_TEST_PAYMENTS=1`), add credits with one click and no money.

## Model

- 1 credit = $0.001 of real cost × markup. Chat 2×, media 2×, prompt-bar voice typing 2× (2026-12-22; before: 1.25×, 1.5×, 1×, which lost money on Standard and Premium).
- Plans (`PLANS` in `packages/shared/src/credits.ts`): Starter $15 15,000/mo, Standard $25 31,250/mo, Premium $95 133,000/mo. Pack: 8,000 credits for $10 (`PACK`), fewer per dollar than any plan because they never expire (2026-12-23; a test keeps this order). Credits work on every feature. No free plan since 2026-12-23: the stored plan `basic` means "no plan", with 0 credits, and is never shown for sale (`PAID` is). A user with no plan can still spend bought credits on our models; chat on their own keys needs a plan.
- `user_credit` row per user: `plan`, `monthly` (this period's plan credits, spent first), `extra` (bought, never expire, may dip below 0), `period_end`, `computer_paid_until`. Made on first read; on read once `period_end` passes (no cron), a user with no plan starts a new period at 0. A paid plan is renewed only by a payment (Payments below); with none 2 days after `period_end` the user has no plan.
- `credit_ledger`: one row per change; the id is the idempotency key, so a retried charge changes nothing.
- Out of credits (`left <= 0`): `OutOfCredits` blocks chat turns and the computer, except own-key chat, which needs a paid plan instead of credits (`stopped` in `agent/lib/credits.ts`; web search, on our key, still stops); the backend returns it as 402 from any route.

## What costs what

| Use | Price source | Where charged |
|---|---|---|
| Chat tokens | `price` on each built-in model in `models.ts` (required); own-key (`byok:`) costs 0 | `apps/ai-agent/agent/hooks/credits.ts`, one charge per turn |
| Computer | By size, billed by the second: 2 CPU/4 GB 8 credits/min, 4/8 15, 6/8 20, 8/8 25 (`computer-sizes.ts`; E2B ≈ $0.17, $0.33, $0.43, $0.53/h) | While it runs, `prepayComputer` (in `userDesktop`, `terminalComputer`, terminal keep-alive) holds each 10-minute window's credits (owner `computer:<user>`, refuses at `available` ≤ 0). `billComputer` (`packages/shared/src/computer.ts`) charges each E2B `paused`/`killed` event's `execution_time` once (ledger id `computer:<event id>`, note "Ns on the computer"), only events after `computer_paid_until` (now "billed up to"), then frees the holds when the computer is off. It runs on E2B's lifecycle webhook (`POST /api/computer/webhook`, `apps/backend/src/computer-webhook.ts`: checks `e2b-signature` against `E2B_WEBHOOK_SECRET`, finds the sandbox's owner, bills at once, idle timeouts included), 5 s after a pause from the app, on the next start, and on the plan page. Without the webhook registered, an idle timeout waits for one of the others (E2B keeps events 7 days). |
| Image, speech, music, transcribe, video | `price` on each `mediaModels` entry (per image, character, second, song; video per second by resolution) | `holdMedia` in `apps/ai-agent/agent/lib/media.ts`: holds the cost first (refused if not there), pays after the call works, frees on failure; video once per job id |
| Vision (`view_file`), visual replay | OpenRouter's real `usage.cost` | same |
| Voice typing, voice notes, words of a call | 2 × what the speech model (`speech.ts`) reports | `apps/backend/src/transcribe.ts` |

Add a built-in model: one entry with its `price` in `models.ts` (`models` or `mediaModels`).

## API

`GET /api/me/usage` → plan, monthly, extra, left, grant, periodEnd, `spent` (per kind this period, plus `today` = last 24 h), `bought` (pack credits, pack refunds taken off), `lastPurchase` (time of the newest purchase or refund), plans, pack.

`GET /api/me/usage/purchases` → `purchases` (every positive or refund ledger row, newest first). The web keeps it in `localStorage` (`hexlop.purchases`) with the `lastPurchase` it is current for and reads it again only when that changes.

## Web (`apps/web/src/features/credits/`)

- `usage.ts`: one zustand store of `/api/me/usage` read by the badge, ring, popover and Settings, so all change together. It reads again 1.5 s and 6 s after a turn, purchase or computer on/off, when the user returns to the tab, every 15 s while a chat works, and every 5 s while the popover or the plan page is open. An idle page never polls (it would keep the database awake). Settings > Plan & usage shows skeletons until it arrives; the purchase list has its own skeleton.
- User card: plan badge, a ring that fills as plan credits are used, and a quick-glance popover (two-row dot meter, per-kind block meters, refill date, "See all").
- Settings > Plan & usage: usage card (orange = earlier this period, white = last 24 hours), Extra credits bar (only after a purchase; credits and dollars used/left), plan cards (Premium has the `.orbit-border` light in `globals.css`), pack, scrollable purchase history.
- Computer panel: shows the 402 message with "See plans".
- Designs: `docs/design/credits-settings.png`, `docs/design/credits-popover.png`.

## Known gaps

- No payments (Whop later); purchases only appear once they write positive ledger rows.
- An image model picked outside `mediaModels` pays the dearest listed image price.
- A crash mid-turn drops that turn's chat charge. (The live view can no longer wake a paused computer: computers are made with `autoResume: false`, and every run is billed from E2B's events.)

## Remove

Delete `packages/shared/src/credits.ts`, `apps/ai-agent/agent/hooks/credits.ts`, `apps/backend/src/credits.ts`, `apps/web/src/features/credits/` and their calls.

## Holds (reserve, then settle) — 2026-12-16

Work whose cost isn't known yet reserves credits first, as LibreChat and LiteLLM do.

- `reserve(db, user, owner, id, want)`: one statement locks the user's `user_credit` row, frees expired holds, and grants up to `want` from `monthly + extra − held`. It's idempotent on `id`, so a retried call returns the first result. It uses PostgreSQL 18's `RETURNING old/new`.
- `settle(db, user, owner, key, cost, reason)`: deletes the owner's holds and charges `cost` once (ledger key). Cost 0 only frees.
- Chat (`agent/hooks/credits.ts`): `turn.started` holds 50 credits. When the turn has spent its hold, it holds what it overspent plus another 50; if the balance can't cover that, the next model call is stopped (so a turn can overshoot by one call at most). `turn.settled` and `session.ended` settle. Turn state is eve `defineState`. A paused turn keeps its hold.
- Media: `holdMedia` around each call.
- Computer: `prepayComputer` refuses when `available` ≤ 0.
- Voice typing (backend) still charges after the call with no check; its daily limit caps it at about 6 credits.
- Holds expire after 2 h; the next `reserve` for that user frees them.
- A failed end-of-turn settle retries 3 times (eve never retries hooks). If it still fails, the charge is kept in turn state, and the next turn pays it first or fails before its first model call. The same ledger key means it's paid once.
- `settle` and `reserve` throw on a NaN or infinite amount. Media with a bad real cost pays its held estimate.
- `user_credit.held` has no repair job: only `reserve` and `settle` change it, each in one atomic statement. The check script asserts it matches `credit_hold`.
- Check: `cd apps/ai-agent && bun --env-file=../../.env scripts/check-credit-holds.ts` (uses a throwaway user, deleted after).
- Web: the credits numbers refetch 1.5 s after any chat turn ends (`refreshUsage` in `features/credits/usage.ts`, called from the busy → idle effect in `chat-agent.ts`). The computer panel's out-of-credits card has "Try again" and its label reads "Off", so a top-up doesn't need a page reload.
- Outage test: `apps/ai-agent/agent/hooks/credits.test.ts` (settle retries, carry-over, and blocking the next turn).

## Payments (billing module) — 2026-12-21

Provider-neutral, so the payment provider can be swapped by writing one file.

- **Rules:** `packages/shared/src/billing.ts`. Tables `billing_payment` (what each payment granted, refunded cents, status `paid | disputed | dispute_lost`) and `billing_subscription` (plan, active, cancel at period end, scheduled plan, period end, `ending`), migrations `0031_billing` and `0044`. `applyEvent(db, provider, event)` is the only code that changes credits for money; every step is one idempotent SQL statement keyed by the provider's ids (`${provider}:${id}`).
- **Replaced and older payments (2026-12-27):** a subscription replaced by a newer one keeps `ending` until Whop says it ended, and is cancelled again on every event until then. If it renews first, that payment is recorded `replaced`, grants nothing and should be refunded by hand. A refund of an older or extra plan payment doesn't end the plan while a later payment still pays for it, and takes back only credits that still exist.
- **Events:** `paid` (new / renewal / upgrade / pack), `refunded` (a share 0..1 of the payment, measured in the buyer's currency), `disputed`, `dispute_won`, `dispute_lost`, `subscription` (snapshot).
- **Provider:** `apps/backend/src/billing/provider.ts` (interface) and `providers/whop.ts` (the only file importing `@whop/sdk`). Env: `WHOP_API_KEY` (needs `payment:charge` for upgrades), `WHOP_ACCOUNT_ID`, `WHOP_WEBHOOK_SECRET`, `WHOP_STARTER_VARIANT`, `WHOP_STANDARD_VARIANT`, `WHOP_PREMIUM_VARIANT` (monthly, no initial price, unlimited stock), `WHOP_SANDBOX=1`. Missing keys: routes answer 404 and the web falls back to test payments. Only Starter's variant missing: `sells("starter")` is false, so its button says "Not available", and everything else (webhooks, renewals, upgrades, cancelling) keeps working. A payment of ours whose plan has no variant answers 400, so Whop retries it. Test payments with live keys: the backend refuses to start.
- **Routes:** `apps/backend/src/billing/routes.ts`. `GET /api/billing` (subscription state, blocked), `POST /api/billing/checkout` (`standard | premium | pack`; plans only without an active subscription), `POST /api/billing/change` (`basic | standard | premium`), `POST /api/billing/webhook` (no session, signature checked; a membership message only says which one changed, its state is read from Whop, because messages can arrive late or out of order), `GET /api/billing/admin/payments?user=` (`ADMIN_USER_IDS` only: each payment and credits spent since, for refund requests).
- **Rules in words:** only auto-renewing monthly plans. A first plan or a pack goes through the hosted checkout (same tab), back to `/dh?billing=paid`, which opens Plan & usage and re-reads for ~30 s. Credits move only on the webhook. Upgrades apply now at the full price: Upgrade (only on plans above the current one; no confirm dialog) goes straight to a checkout of the plan's own variant with metadata `upgrade: true`. On payment a new period starts, the plan's grant is added to the old plan's leftover monthly credits (`greatest(monthly, 0)`; all expire with the new period), and the new subscription's webhook ends the old one. Paid below the price without one of our promo codes: recorded `underpaid`, nothing granted (and its refund or dispute changes nothing). A payment with Whop's `promo_code_id` (codes exist only if made in our Whop account, each limited to its plans; e.g. `ALPHA`: Standard, 100% off the first month, 100 uses) gets the full grant. A lower plan starts at the next renewal: "Switch to …" on its card asks for a confirm, `/change` sets Whop's `scheduled_variant_id` (not in the SDK's types, so the answer is checked), nothing is charged, and the banner above the cards has a "Don't switch" undo. The renewal then charges the lower price and its grant replaces what was left. While a cancellation is pending Whop refuses a switch, so `/change` answers 409 and the button is hidden; cancelling clears a pending switch. Cancel lives in a "Cancel subscription" block under Billing history; it applies at period end, no refund, and a banner above the plan cards says when it ends, with a "Don't cancel" undo. When a plan ends (cancelled at period end, full refund, chargeback) and no other subscription of theirs is active (Whop reports the old plan ended before the upgrade's payment, so an upgrade must not reset the credits it carries over; sandbox run 2026-12-21, check G3) the user is on Basic from then: 1,000 credits and a new month; the old plan's credits don't stay. `user_credit.granted` (migration 0032) holds the plan credits the period started with (grant plus any carried over), shown as "of N total" and used for the "used" bar; null on old rows means the plan's grant. A renewal grants the (new) plan's full credits, replacing what was left. Refunds take back `credits granted × share` (plan credits first, then bought, which may go negative and blocks all spending until paid). A full refund of a plan payment, or a chargeback, ends the plan now and cancels the subscription. A chargeback takes the credits back at once and blocks new purchases until won (credits return as bought credits). Packs are untouched by plan changes. Refund and chargeback rows show in Billing history; they don't count as usage.
- **Web:** `apps/web/src/features/billing/billing.tsx` (plan and pack buttons, confirm messages, "Renews / Ends / Switches on" line, the return toast).
- **Check:** `apps/backend/test/billing*.test.ts` and `whop-*.test.ts` (need `TEST_DATABASE_URL`; also second subscriptions, refunds of older payments, switches and cancels). `billing.test.ts`: redelivery, renewal without roll-over, full-price upgrade with leftover credits carried, underpaid upgrade, partial and full refunds into debt, chargeback and win, lost-first dispute, paid-plan expiry after the grace. Signed-webhook check against a running backend: `apps/backend/scripts/upgrade-check.ts` (3/3, 2026-12-21).
- **Sandbox findings (2026-12-21, real purchases, refunds and plan changes):** Whop only redirects to https, so on `http://localhost` the buyer stays on Whop's success page (the webhook still adds the credits). Webhooks need an `api_version_date` pin, or Whop sends the old shapes (`payment: {id}`, numbers for money); both are read. Whop takes `scheduled_variant_id` only in its own update. Prorated upgrades are off on this Whop account (`variant_change_disabled`); upgrades are a new full-price checkout anyway. An earlier prorated design went through a new checkout (tested: Standard with 29.85 days left → Premium, Whop asked $30.10 today then $50.00/month from 20 Jan; after paying, Premium active with 70,000 credits and a 30-day period, Standard canceled in Whop and inactive here). The refund call answered 401 with the sandbox key: the API key needs the refund permission, or expired upgrade payments stay recorded `expired` for a manual refund in Whop. Timestamps are written as UTC ISO strings (a `Date` was written in the server's local time). Attack suite: `apps/backend/scripts/billing-attack.ts`.
- **Tax:** the app shows prices before tax (`TAX_NOTE`) and never works tax out itself; Whop's checkout adds it from the buyer's address. These are Whop settings, not code:
  - Account: `tax_type: exclusive` (added on top) and `tax_remitted_by: whop` (Whop sends it on for the US, EU and UK only).
  - Product ("Hexlop plans and credits"): `tax_category: software_business`. Without a category Whop charged no tax in New York and Bangladesh. The three plan variants and the pack all sit on this product; the pack's checkout reads the product from the Standard variant (`providers/whop.ts`).
  - Companies can tick "I'm buying on behalf of a company" and enter a tax number (already on, nothing to set).
  - Rates for every country, US state and Canadian province: [tax-rates.md](tax-rates.md).
- **Whop's other fees:** adaptive pricing is on for plans and packs, so where Whop offers the buyer's own currency, the buyer pays the conversion. Pay-later methods (15-25% of the sale, taken from us) are off for packs. The rest can't be passed on at checkout, only covered by the price. Measured on a $10 pack paid by card in Bangladesh ($11.50 with tax): we keep $8.83. Whop takes $0.31 card (2.7% of the total with tax) + $0.30 fixed + $0.23 tax service (2%) + $0.17 foreign card (1.5%) + $0.09 orchestration + $0.07 fraud check. Without tax it was $9.13.
- **Changing a price:** Whop refuses a new price on a plan variant that has buyers. Change `PLANS`, make a new variant on the same product, and put its id in `WHOP_*_VARIANT` (local `.env` and Railway); promo codes are tied to a variant, so remake them too. Someone still on the old variant must be moved (`scheduled_variant_id`) before their renewal: a payment on an unknown variant, or below the new price, grants nothing.
- **Before selling on the live account:** set the same account and product settings, and fill in Settings > Tax (VAT/GST status; Whop may pause payouts until it is done).
- **Usage window (ⓘ):** next to the meters' legend, `features/credits/window-info.tsx` explains that "Last 24 hours" is rolling (exact start time) and "This month" ends at the refill, in the user's time zone.
- **Renewal after a switch (2026-12-28, sandbox):** Premium switched to Starter renewed at $17.25 with tax, reason `subscription_cycle`; the app moved to Starter with 15,000 credits and left the pack credits alone. The live variants must renew every 30 days, like the sandbox ones.
- **Not done:** account deletion doesn't cancel the subscription yet; routines show the out-of-credits error rather than a paused state; Bangladesh payouts are set up in the Whop dashboard.
