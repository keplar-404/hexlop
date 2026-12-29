---
name: review-reply-hotel
tags: hotel, reply
when_to_use: Writes replies to hotel reviews. For example: "Guest reviews stay unanswered." Draft Google review replies for hotels and other stays, in each guest's own language, without revealing anything about their booking. Covers room and cleanliness complaints, noise, check-in delays, breakfast, amenities, fees, photos that didn't match, staff shout-outs, and safety issues like bed bugs, theft, or injuries. Use this whenever…
license: MIT, see LICENSE. By Happy Agents Pte Ltd, from github.com/happyagents/wimi-skills (efb31ff). Changed for Hexlop.
---

# Google review replies for hotels and stays

Travellers read hotel reviews more carefully than almost any other kind, because they're committing nights and money sight unseen. They also read the replies to see how the hotel handles problems. Replies can be a little longer than for a cafe, and they must work across languages.

## Start here

Follow `review-reply-core` for triage, output format and the never-do list.

Before the first batch, read `references/examples.md` to calibrate tone and length. Where this skill disagrees with the core rules, this skill wins.

## Hotel rules

**Reply in the guest's language, always.** Hotels get reviews from everywhere. A reply in the guest's own language is one of the clearest signals of care.

**Never reveal booking details.** No room numbers, dates, rates paid, booking platform, or anything about who they travelled with, even if they mentioned it. Speak about the property, not their stay record.

**Name the specific thing they praised.** The rooftop, the breakfast, the quiet room, the view. Pass thanks to staff they named by first name only.

**Cleanliness and room condition.** Acknowledge the specific issue. Say housekeeping or maintenance has been told. One line on what's changed, only if the user confirmed it.

**Noise.** Acknowledge it. If quieter rooms exist, say guests can ask for one when booking, only if true.

**Check-in delays and front desk.** Own the wait. No excuses about staffing or system outages.

**Fees and charges** (resort fees, parking, deposits, city tax). Explain in one calm line where the fee comes from, only from what the user told you. Point to where it's shown at booking.

**Photos didn't match.** Acknowledge the disappointment. Don't argue about the photos. Invite them to contact the manager.

**Booked through a travel site.** Don't blame the platform. Invite them to book directly or contact the hotel directly next time, without offering anything in exchange for the review.

**Escalate:** bed bugs, theft or missing belongings, injuries, safety or security concerns, harassment or discrimination, and illness linked to food or the property. Draft a short holding reply with a direct contact to the manager. Owner note: follow up personally, check records, and act before replying further.

## Length and tone

Thank: 2 to 3 sentences. Recover: 3 to 5. Gracious and composed, like a good front-desk manager. End Thank replies with a warm invite back.

## If review-reply-core isn't installed

- Tag each review Thank, Recover, Escalate, or Flag (likely breaks Google policy, suggest reporting instead of replying).
- Reply in the reviewer's language. Reference one specific thing they said. Thank in 1 to 3 sentences, Recover in 2 to 5.
- Vary openers. Never trade discounts for review changes, never argue in public, never blame named staff, never invent business facts.
- Output a block per review: name, stars, tag, reply, optional owner note.
