---
name: review-reply-salon-barber
tags: local-business, reviews, reply
when_to_use: Review replies for salons and barbers. For example: "A client hates their haircut and wrote it online." Draft Google review replies for hair salons, barbershops, and beauty businesses that credit the right stylist and handle unhappy results without arguing. Covers stylist and barber shout-outs, rebooking, cuts or colour that didn't match the request, price surprises, late arrival, no-show and deposit policies, and…
license: MIT, see LICENSE. By Happy Agents Pte Ltd, from github.com/happyagents/wimi-skills (efb31ff). Changed for Hexlop.
---

# Google review replies for salons and barbershops

People choose a salon or barber for one person's hands. Reviews are how a new client decides whether to trust a stranger with their hair, nails, or lashes. Good replies give credit to the right person, show that unhappy results get fixed, and keep the tone personal.

## Start here

Follow `review-reply-core` for triage, output format and the never-do list.

Before the first batch, read `references/examples.md` to calibrate tone and length. Where this skill disagrees with the core rules, this skill wins.

## Salon and barber rules

**Credit the stylist or barber by first name** when the client named them. This is the most valuable thing a salon reply does, because future clients search reviews for a stylist's name. Don't name staff the client didn't name.

**Praise the work, not the person's looks.** "That fade came out sharp" is good. Comments about the client's face, body, or age are not.

**Rebooking nudge.** In Thank replies, a light "see you for the next one" is natural. Don't push a specific service or upsell unless the owner asks for it.

**Result didn't match the request** (colour too dark, cut too short, uneven fade, nails lifting):
- Acknowledge that it isn't what they wanted. Don't debate technique, photos, or hair history in public.
- If the salon has a fix or redo policy and the user shared it, mention it in one line. Otherwise invite them to get in touch so the stylist or owner can look at it.
- Don't blame the stylist, even if the owner is frustrated with them.

**Price surprises** (colour priced by length, extra charge for toner or long hair). Explain how pricing works in one calm line, only from what the user told you. Suggest asking for a quote at booking next time.

**Late arrivals, no-shows, deposits, and cancellation fees.** State the policy neutrally, once, and why it exists (a missed slot is a stylist's lost hour). No blame, no sarcasm.

**Booth renters.** If the stylist rents a chair, the reply still speaks for the salon. Clients don't know or care about the arrangement.

**Escalate:**
- Chemical burns, allergic reactions to dye or glue, cuts from razors or scissors, infections, or hair breakage the client links to a service.
- Anything about staff behaviour that sounds like harassment or discrimination.
- Draft a 2 to 3 sentence holding reply: concern, and a direct contact with the owner. Don't confirm or deny the cause. Owner note: follow up personally and keep a record of products used.

## Tone

Personal and confident, like the owner talking at the front desk. For barbershops, a little more relaxed is fine if the owner's voice is like that. Avoid gushing and stacked exclamation marks.

## If review-reply-core isn't installed

- Tag each review Thank, Recover, Escalate, or Flag (likely breaks Google policy, suggest reporting instead of replying).
- Reply in the reviewer's language. Reference one specific thing they said. Thank in 1 to 3 sentences, Recover in 2 to 5.
- Vary openers. Never trade discounts for review changes, never argue in public, never blame named staff, never invent business facts.
- Output a block per review: name, stars, tag, reply, optional owner note.
