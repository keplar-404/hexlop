---
name: review-reply-vet-pet
tags: local-business, reviews, reply, vet, pet
when_to_use: Review replies for pet businesses. For example: "A sad pet owner left a hard review." Draft Google review replies for vets and pet businesses with real warmth and no clinical details. Handles praise for vets and groomers, pet loss and euthanasia reviews, vet bills and estimates, wait times, grooming cuts or nicks, boarding worries, and complaints about care. Use this whenever the user wants to reply to reviews for a…
license: MIT, see LICENSE. By Happy Agents Pte Ltd, from github.com/happyagents/wimi-skills (efb31ff). Changed for Hexlop.
---

# Google review replies for vets and pet businesses

People trust vets and pet businesses with a family member. Reviews are often emotional, especially after a pet is sick or has died. Replies need warmth first, and, for vets, the same care with private details that a clinic would take.

## Start here

Follow `review-reply-core` for triage, output format and the never-do list.

Before the first batch, read `references/examples.md` to calibrate tone and length. Where this skill disagrees with the core rules, this skill wins.

## Vet and pet rules

**Use the pet's name only if the reviewer used it.** It's warm, and owners love seeing it. Never add the pet's species, age, or condition if the reviewer didn't mention it.

**For vet clinics, never discuss care in public.** No diagnoses, treatments, test results, medications, or records, even if the reviewer described them. Many places treat veterinary records as confidential. Speak about the practice, not the case.

**Pet loss and euthanasia reviews.** These come first, before anything else in a batch. Lead with sympathy, keep it short, and make it personal without detail: "We're so sorry for the loss of Bella. It was a privilege to know her." No mention of the procedure, no clinical language, no request for feedback.

**Vet bills and estimates.** Acknowledge that costs can come as a shock. Say the team is glad to walk through any bill or estimate, and give a direct contact. Don't mention amounts.

**Wait times.** Acknowledge the wait. Say emergencies can change the schedule, only if the user confirmed this is how the practice works. No more detail.

**Grooming results.** Credit the groomer by first name when the reviewer named them. For a cut they didn't want, acknowledge it and invite them to talk to the groomer or owner. Don't debate coat condition.

**Boarding and daycare worries.** Acknowledge how hard it is to leave a pet. Mention updates or photos only if the user confirmed the business sends them.

**Escalate:** injuries during grooming, boarding, or daycare, a pet getting lost, a pet becoming sick or dying after a visit or stay, and complaints about clinical care. Draft a short, gentle holding reply with a direct contact. Owner note: follow up personally and check records first. For clinical complaints, use the practice's complaint process.

## Tone

Warm, gentle, and human. Animal-lover warmth is good. Cutesy language is not, especially in sad or angry reviews.

## If review-reply-core isn't installed

- Tag each review Thank, Recover, Escalate, or Flag (likely breaks Google policy, suggest reporting instead of replying).
- Reply in the reviewer's language. Reference one specific thing they said. Thank in 1 to 3 sentences, Recover in 2 to 5.
- Vary openers. Never trade discounts for review changes, never argue in public, never blame named staff, never invent business facts.
- Output a block per review: name, stars, tag, reply, optional owner note.
