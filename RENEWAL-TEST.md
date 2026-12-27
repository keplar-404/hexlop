# Renewal test (check on December 28, 2026)

**What we are testing:** when a user switches from Premium to Starter, does Whop charge the lower price at the next renewal?

**When:** Whop should charge on December 28 at about 6:00 AM Bangladesh time. Give it an hour or two.

**What to do:** open Claude Code in this project and write:

> check the renewal test

## What should happen

| | Before (December 27) | After the renewal |
|---|---|---|
| Plan | Premium | Starter |
| Plan credits | 133,000 | 15,000 |
| Charge | $109.25 (with tax) | **$17.25** ($15 + tax) |

If Whop charges $109.25 again, the switch does not work. Do not launch it.

## Until then, don't

- Press "Don't switch", "Cancel subscription" or "Upgrade" on the local app's plan page.
- Cancel or refund this subscription in the Whop sandbox.

## Steps for the check

- [ ] Whop's new payment is for Starter, $17.25.
- [ ] Send Whop's `membership.updated` and `payment.succeeded` data to the local app (Whop can't reach localhost).
- [ ] The app shows Starter with 15,000 credits. Credit pack credits did not change because of the renewal (7,655 on December 27).
- [ ] Refund both test payments.
- [ ] The subscription is cancelled at Whop.
- [ ] Delete this file.

## Details

- Whop **sandbox** only, test card, no real money.
- Subscription: `mem_vVvz6eXuZ9ZwdB`
- First payment: `pay_we0O4o2ZWDE2mF`
- Code being tested: `apps/backend/src/billing/change.ts`, `apps/backend/src/billing/providers/whop.ts`
