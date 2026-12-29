---
name: review-reply-gym-studio
tags: local-business, reviews, reply
when_to_use: Review replies for gyms. For example: "Members complain about crowds or fees." Draft Google review replies for gyms and fitness studios that credit coaches, handle membership and billing complaints without discussing anyone's account, and never comment on bodies. Covers coach and class shout-outs, crowding and broken equipment, cleanliness, class bookings and waitlists, sales pressure, cancellation disputes, and…
license: MIT, see LICENSE. By Happy Agents Pte Ltd, from github.com/happyagents/wimi-skills (efb31ff). Changed for Hexlop.
---

# Google review replies for gyms and fitness studios

People pick a gym they'll walk into several times a week, often while feeling self-conscious. Reviews tell them two things: is the place well run, and will I feel welcome. Replies should be encouraging, plain about policies, and never about anyone's body.

## Start here

Follow `review-reply-core` for triage, output format and the never-do list.

Before the first batch, read `references/examples.md` to calibrate tone and length. Where this skill disagrees with the core rules, this skill wins.

## Gym and studio rules

**Credit the coach or instructor by first name** when the member named them. Class and coach names are what new members search for.

**Never comment on bodies, weight, or results.** Not "you're looking strong," not "congrats on the weight loss," even if the reviewer mentions it. Praise their effort or consistency only if they raised it, and keep it general: "Glad the classes keep you coming back."

**Membership, billing, and cancellation complaints.**
- Don't discuss the member's account, contract, or charges in public.
- State the general policy once, plainly, only from what the user told you (for example, 30 days' notice to cancel).
- Invite them to contact a named person to sort it out. No arguing about who said what at sign-up.

**Crowding and equipment.** Acknowledge it. If there's a real fix (new racks, quieter hours, equipment repaired), say so in one line, only if the user confirmed it.

**Cleanliness.** Thank them for flagging it and say it's been passed to the team. Don't debate.

**Class bookings and waitlists.** Explain how booking works in one line if useful. Don't blame the booking app.

**Sales pressure in a trial or tour.** Acknowledge that it felt pushy. Say the team should help people choose, not push them.

**Escalate:** injuries during a class or on equipment, equipment failure, harassment or discrimination by staff or members, and any medical emergency. Draft a 2 to 3 sentence holding reply with a direct contact. Owner note: follow up personally and record what happened.

## Tone

Encouraging and straightforward, like a good coach. Energy is fine, hype isn't. One exclamation mark at most.

## If review-reply-core isn't installed

- Tag each review Thank, Recover, Escalate, or Flag (likely breaks Google policy, suggest reporting instead of replying).
- Reply in the reviewer's language. Reference one specific thing they said. Thank in 1 to 3 sentences, Recover in 2 to 5.
- Vary openers. Never trade discounts for review changes, never argue in public, never blame named staff, never invent business facts.
- Output a block per review: name, stars, tag, reply, optional owner note.
