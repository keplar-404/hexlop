---
name: review-reply-core
tags: local-business, reviews, reply
when_to_use: Rules for replying to any Google review. For example: "I don't know what to say to an angry review." Universal rules for replying to Google reviews for any local business. Covers triage, tone, length, language, Google review policy flags, escalation, and output format. Use this whenever someone asks to reply to, respond to, answer, or draft responses to Google reviews, Google Business Profile reviews, Google Maps…
license: MIT, see LICENSE. By Happy Agents Pte Ltd, from github.com/happyagents/wimi-skills (efb31ff). Changed for Hexlop.
---

# Google review replies: core rules

A review reply has two readers. The person who wrote the review, and every future customer who scrolls past it while deciding where to go. Write for both. The second reader matters more, because there are more of them.

These rules apply to every business type. Business-type skills add rules on top. Where a business-type skill disagrees with this file (for example, clinics must not reference specifics), the business-type skill wins.

## 1. Get the inputs

Accept reviews in any form: pasted text, screenshots, a CSV or export, or a list typed out by hand.

What helps, in order of importance:
1. Business name and type.
2. A sign-off (owner first name, or "The [Business] team").
3. Voice notes: how the owner talks, words they use or avoid, anything they always mention. If the user shares voice rules or sample replies, follow them over the defaults here.
4. A contact route for complaints (phone, email, or "ask for [name]").

If something is missing, don't stop to interview the user. Draft with clear placeholders like `[Business name]` or `[phone]`, then ask for the missing pieces once at the end.

## 2. Triage every review before writing

Tag each review with one of these:

- **Thank.** Positive, 4 or 5 stars, no complaint inside.
- **Recover.** 1 to 3 stars, or any complaint, even inside an otherwise positive review.
- **Escalate.** Health, safety, injury, illness, allergic reaction, discrimination, harassment by staff, or a legal threat. Draft a short holding reply and tell the owner to handle it personally.
- **Flag.** The review likely breaks Google's review policies. Don't draft a reply by default. Tell the owner which policy it seems to break and suggest reporting it from their Business Profile. Offer a short, neutral reply only if they still want one.

Common reasons to flag:
- Fake or spam: no sign of a real visit, copy-pasted text, a burst of similar reviews.
- Off-topic: about politics, a news story, or a different business.
- Conflict of interest: a competitor, a current or former employee, or the owner's own review.
- Profanity, harassment, hate speech, or threats.
- Personal information about staff or other customers (phone numbers, addresses, full names used to attack).
- Impersonation or illegal content.

When unsure, treat it as Recover, not Flag. Reporting a genuine unhappy customer as fake looks bad and rarely works.

## 3. Write the reply

1. **Reply in the reviewer's language.** If the review is in Spanish, the reply is in Spanish. Don't translate the review to English and reply in English.
2. **Be specific.** Reference one concrete thing the reviewer said. "Glad the short rib hit the spot" reads like a person. "Thank you for your feedback" reads like a machine.
3. **Keep it short.** Thank: 1 to 3 sentences. Recover: 2 to 5 sentences. Escalate: 2 to 3 sentences.
4. **Vary openers across a batch.** If every reply starts with "Thank you so much," future readers notice. Rotate the opening and the structure.
5. **Recover pattern.** Acknowledge the specific problem. Own what was in the business's control, without grovelling. Add one line on what's changing, or one calm fact that corrects the record. Invite them to continue offline through a named contact route. Stop there.
6. **Star-only reviews** (no text) get one short line. Don't invent what they liked.
7. **Old reviews** are worth replying to. If a review is several months old, a brief "Sorry we missed this" is enough. Don't over-apologise.
8. **Mention what and where, naturally.** Saying "our Gulberg location" or "our new brunch menu" once in a while helps future readers. Never stuff keywords.
9. **Sign off consistently.** Same sign-off across the batch.

### Never do these

- Offer a discount, freebie, or refund in exchange for changing or removing a review.
- Ask the reviewer to edit or delete their review.
- Argue facts in public or call the reviewer a liar.
- Blame a named staff member.
- Share anything about the reviewer that they didn't put in the review (visit history, order details, account info).
- Use the reviewer's last name.
- Mention competitors.
- Promise something the owner hasn't confirmed (a refund, a fix, a free meal).
- Invent business facts. Policies, hours, menu items, and prices come from the user. If you need one and don't have it, use a placeholder.

## 4. Output format

For each review, use this block:

```
**[Reviewer first name, or "Reviewer"] · [stars]★ · [Thank | Recover | Escalate | Flag]**
> [Draft reply]
Owner note: [only if needed, for example "Call this guest" or "Report under conflict of interest"]
```

After the last block, add one summary line: how many to thank, recover, escalate, and flag. Then list any placeholders the user needs to fill.
