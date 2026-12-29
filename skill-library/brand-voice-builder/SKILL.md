---
name: brand-voice-builder
tags: local-business, reviews, brand
when_to_use: Builds a voice guide for replies. For example: "Every reply sounds different." Build a brand voice guide for a local business so every Google review reply sounds like the owner, not a template." Pairs with all review-reply skills.ai).
license: MIT, see LICENSE. By Happy Agents Pte Ltd, from github.com/happyagents/wimi-skills (efb31ff). Changed for Hexlop.
---

# Brand voice builder

The difference between a reply that sounds like the owner and one that sounds like software is a handful of decisions: how formal, which words, what gets mentioned, how complaints get handled, and how it's signed. This skill makes those decisions once and writes them down, so every future reply follows them.

## 1. Gather material

Use the best source available, in this order:
1. **Replies the owner already wrote.** Five to ten is plenty. This is the most accurate source by far.
2. **Their own words elsewhere:** website About page, menu or service descriptions, social captions, or messages to customers.
3. **A short interview,** if there's nothing else, or to fill gaps.


### The interview

Ask all of these in one message, so the owner can answer in one go. Give a quick example for each. Skip any you can already answer from their material.

1. Business name, type, and area (for example, "Studio Nine, a barbershop in Gulberg").
2. How do you want to sound with customers? Three words is enough (for example, "warm, short, a bit cheeky").
3. How should replies be signed? (Your first name, "The [Business] team," or nothing.)
4. Anything you always want mentioned when it fits? (A signature dish, a staff member's name, catering, a loyalty card, booking online.)
5. How should complaints be handled? Who should unhappy customers contact, and how? Any redo, refund, or return policy to state?
6. Anything replies must never say? (Prices, competitors, medical claims, certain words or emojis.)

Also note which languages their customers write in, if they mention it.

## 2. Analyse

If you have past replies, look for:
- Formality: contractions or not, greetings, how they address the customer.
- Length: typical sentences per reply.
- Signature phrases and words they repeat. Keep the good ones. Flag the tired ones ("Thank you for your feedback").
- What they mention: staff, dishes or services, the neighbourhood, an invite back.
- How they handle complaints: apology style, whether they explain, how they take it offline.
- Punctuation habits: exclamation marks, emojis, capitals.

Keep what sounds like a person. Drop habits that hurt them with future readers, like arguing, copy-paste openers, or long apologies, and say why.

## 3. Output

Produce three things, in this order.

### A. Voice guide

```
# [Business name] voice guide

## Who we are
One or two sentences: what the business is, where, and who it serves.

## How we sound
Three tone words, each with a one-line "this, not that" example.

## Words we use
Phrases and words that sound like us.

## Words we avoid
Phrases, words, emojis, or punctuation we don't use, with the reason.

## What we mention when it fits
Staff (first names, only when the customer named them), signature items or services, invites back, any nudge the owner chose.

## How we handle complaints
The pattern, the contact route, and any policy wording, exactly as the owner gave it.

## Never say
Hard rules.

## Sign-off
Exactly how replies end.

## Languages
Reply in the customer's language. Notes on any language the owner wants handled differently.
```

### B. Reply rules (compact)

A short version of the guide, written as plain instructions. Keep it to the rules that change replies: tone, length, sign-off, what to mention, complaint handling and contact route, never-say list. No headings, no examples, one rule per line.

### C. Two sample replies

Write one reply to a glowing review and one to a 2-star complaint, both in the new voice, so the owner can check it sounds right. Label them as samples.

End by asking if anything sounds off, and adjust.

See `references/example.md` for a finished example.
