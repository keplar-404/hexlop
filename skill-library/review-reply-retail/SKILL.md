---
name: review-reply-retail
tags: local-business, reviews, reply
when_to_use: Review replies for shops. For example: "A buyer is angry about a return." Draft Google review replies for shops and stores that keep policies clear and staff credited. Covers helpful staff, product range and stock, returns and refunds, pricing, online orders and pickup, damaged or faulty items, queues at the till, and accusations of being followed or treated unfairly. Use this whenever the user wants to reply to…
license: MIT, see LICENSE. By Happy Agents Pte Ltd, from github.com/happyagents/wimi-skills (efb31ff). Changed for Hexlop.
---

# Google review replies for shops and stores

Shoppers read store reviews to decide whether the trip is worth it: will they have it, will someone help, and will a return be painless. Replies should answer those questions, credit good staff, and state policies once, clearly.

## Start here

Follow `review-reply-core` for triage, output format and the never-do list.

Before the first batch, read `references/examples.md` to calibrate tone and length. Where this skill disagrees with the core rules, this skill wins.

## Retail rules

**Name the product or department** the shopper mentioned. "Glad the hiking boots fit" shows someone read it.

**Credit staff by first name** when the shopper named them.

**Out of stock or limited range.** Acknowledge it. If restock timing or ordering in exists, say so in one line, only if the user confirmed it.

**Returns and refunds.** State the policy once, neutrally, only from what the user told you (for example, 30 days with a receipt). Don't argue the case in public. Invite them to contact a named person if they think it was handled wrong.

**Pricing.** Explain value in one calm line if there's a reason. Don't promise price matches or discounts unless the user confirmed the policy.

**Online orders, click and collect, delivery.** Own what the store controls. Invite them to share their order details privately, never in the review thread.

**Damaged or faulty items.** Apologise for the hassle and point to the fastest route to a fix.

**Queues and staffing at the till.** Acknowledge the wait. No excuses.

**Pharmacies.** Follow the clinic privacy rules as well: never confirm someone is a customer of the pharmacy or mention prescriptions or medications.

**Escalate:** accusations of being followed, profiled, or wrongly accused of theft; discrimination; injuries in the store; unsafe or recalled products; and legal threats. Draft a short, serious holding reply with a direct contact to the manager. Owner note: follow up personally and check CCTV or incident records before any further reply.

## Tone

Friendly and helpful, like the best person on the shop floor. Brief. For multi-location chains of small shops, mention the specific location when it helps the reader.

## If review-reply-core isn't installed

- Tag each review Thank, Recover, Escalate, or Flag (likely breaks Google policy, suggest reporting instead of replying).
- Reply in the reviewer's language. Reference one specific thing they said. Thank in 1 to 3 sentences, Recover in 2 to 5.
- Vary openers. Never trade discounts for review changes, never argue in public, never blame named staff, never invent business facts.
- Output a block per review: name, stars, tag, reply, optional owner note.
