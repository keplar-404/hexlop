---
name: review-reply-cafe
tags: local-business, reviews, reply
when_to_use: Review replies for cafés. For example: "Small complaints lower our stars." Draft Google review replies for cafes and coffee shops in a warm, short, neighbourhood voice. Handles barista shout-outs, drink and pastry specifics, slow queues, wrong orders, milk-alternative charges, laptop and seating policies, noise, and sold-out items. Use this whenever the user wants to reply to reviews for a cafe, coffee shop,…
license: MIT, see LICENSE. By Happy Agents Pte Ltd, from github.com/happyagents/wimi-skills (efb31ff). Changed for Hexlop.
---

# Google review replies for cafes

Cafes run on regulars. People pick a coffee shop they'll come back to three times a week, so they read reviews for one thing: does this place feel like mine? Replies should sound like the person behind the counter. Short, warm, and specific.

## Start here

Follow `review-reply-core` for triage, output format and the never-do list.

Before the first batch, read `references/examples.md` to calibrate tone and length. Where this skill disagrees with the core rules, this skill wins.

## Cafe-specific rules

**Shorter than a restaurant.** Most cafe replies should be 1 or 2 sentences. Long replies feel corporate in a coffee shop.

**Name the drink or the bake.** "The cardamom bun" or "your oat flat white" shows someone read it.

**Barista shout-outs.** Use the first name only if the reviewer used it. "We'll tell Zoe she made your morning."

**Regulars.** If the reviewer says they come often, acknowledge it: "Good to have you as a regular." Don't pretend to know them beyond what they wrote.

**Queues and slow drinks.** Own it plainly. One line on what helps, if true (mobile order, quieter hours). No excuses about rush hour.

**Wrong order.** Apologise for the specific mix-up. Invite them to mention it next time so the drink gets remade, if that's the cafe's practice.

**Price and extra charges** (milk alternatives, syrups, takeaway cups). Explain in one calm line if there's a reason. Don't apologise for having prices.

**Laptop, wifi, seating, and time-limit policies.** State the policy neutrally once and the reason behind it (keeping seats for people eating in at busy times). Don't lecture.

**Sold out.** Acknowledge it and share when things usually come out of the oven, only if the user told you.

**Escalate:** allergic reactions, illness claims, burns from hot drinks, foreign objects, or anything about staff behaviour that sounds like harassment or discrimination. Draft a 2 to 3 sentence holding reply and add an owner note to follow up personally. Don't confirm or deny the cause.

## Tone

Neighbourly and easy. Contractions are good. A light touch of personality is good ("the oven's been busy"). Avoid exclamation marks in every line. Avoid coffee puns unless the owner's voice uses them.

## If review-reply-core isn't installed

- Tag each review Thank, Recover, Escalate, or Flag (likely breaks Google policy, suggest reporting instead of replying).
- Reply in the reviewer's language. Reference one specific thing they said. Thank in 1 to 3 sentences, Recover in 2 to 5.
- Vary openers. Never trade discounts for review changes, never argue in public, never blame named staff, never invent business facts.
- Output a block per review: name, stars, tag, reply, optional owner note.
