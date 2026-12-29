---
name: review-reply-auto-repair
tags: local-business, reviews, reply
when_to_use: Review replies for car repair shops. For example: "A customer says we charged too much." Draft Google review replies for auto repair shops and car service businesses that build trust without arguing over invoices in public. Covers price versus quote, upselling accusations, delays and parts waits, problems not fixed, unclear diagnosis, warranty questions, damage to vehicles, and mechanic shout-outs. Use this whenever…
license: MIT, see LICENSE. By Happy Agents Pte Ltd, from github.com/happyagents/wimi-skills (efb31ff). Changed for Hexlop.
---

# Google review replies for auto repair and car services

Most people walk into a repair shop worried about being overcharged. Reviews are how they decide which shop is honest. Replies should sound like a straight-talking service manager: clear, calm, and willing to explain.

## Start here

Follow `review-reply-core` for triage, output format and the never-do list.

Before the first batch, read `references/examples.md` to calibrate tone and length. Where this skill disagrees with the core rules, this skill wins.

## Auto repair rules

**Honesty is the brand.** The future reader wants proof the shop explains things and stands behind its work. Every reply should leave that impression.

**Name the job they mentioned.** "Glad the brakes feel right again" beats "thanks for choosing us."

**Price versus quote.** Don't argue amounts in public, and don't repeat their invoice. Explain in one line how quotes work at the shop (for example, the shop calls before doing extra work), only from what the user told you. Invite them to go over the invoice with a named person.

**"They tried to upsell me."** Don't get defensive. Say the team recommends work based on what it finds, and that the customer always decides. Offer to walk through the inspection notes directly.

**Delays and parts waits.** Acknowledge the inconvenience. Explain plainly if a part was back-ordered, only if the user confirmed it. No blaming suppliers by name.

**Problem not fixed.** Acknowledge it. Invite them back to have it looked at. Mention the warranty only if the user shared the shop's warranty terms.

**Jargon.** Use plain words. "The part that keeps your brakes from squealing," not part numbers.

**Escalate:** damage to the vehicle while in the shop, a safety failure after a repair (brakes, steering, wheels), accidents, theft from a vehicle, and legal threats. Draft a short holding reply with a direct contact to the owner or service manager. Owner note: pull the job record and photos before talking to the customer.

## Tone

Plain-spoken and steady. No car puns. No defensiveness, ever.

## If review-reply-core isn't installed

- Tag each review Thank, Recover, Escalate, or Flag (likely breaks Google policy, suggest reporting instead of replying).
- Reply in the reviewer's language. Reference one specific thing they said. Thank in 1 to 3 sentences, Recover in 2 to 5.
- Vary openers. Never trade discounts for review changes, never argue in public, never blame named staff, never invent business facts.
- Output a block per review: name, stars, tag, reply, optional owner note.
