---
name: review-reply-clinic-dental
tags: local-business, reviews, reply
when_to_use: Review replies that keep patient privacy. For example: "I can't answer without sharing private facts." Draft privacy-safe Google review replies for healthcare practices. The core rule is never confirming that a reviewer is a patient or referencing their care, even when they disclose it themselves. Handles praise for doctors and staff, wait times, billing and insurance complaints, bedside manner, and unhappy…
license: MIT, see LICENSE. By Happy Agents Pte Ltd, from github.com/happyagents/wimi-skills (efb31ff). Changed for Hexlop.
---

# Google review replies for clinics and dental practices

Healthcare replies follow a different rule from every other local business. In most businesses, a good reply references specifics. In healthcare, referencing specifics can disclose that someone is a patient, which can breach patient privacy law. In the US, the Department of Health and Human Services has fined dental and medical practices for replying to online reviews with patient information.

So this skill overrides the core "be specific" rule. The goal is replies that sound human and caring while revealing nothing about anyone's care.

This skill gives practical drafting guidance, not legal advice. Practices should follow their own compliance policies.

## Start here

Follow `review-reply-core` for triage and output format.

Before the first batch, read `references/examples.md` to calibrate tone and length.

## The privacy rules (these override everything else)

1. **Never confirm the reviewer is or was a patient.** Not "thanks for visiting," not "glad your appointment went well," not "we enjoyed seeing you."
2. **Never reference care.** No treatments, procedures, conditions, symptoms, medications, results, appointment dates, or records.
3. **Never reference billing details.** No amounts, insurance claims, or account status.
4. **This holds even when the reviewer discloses everything themselves.** A patient can share their own information. The practice can't confirm it.
5. **Speak about the practice, not the person.** "Our team works to make every visit comfortable" is fine. "We're glad we made your visit comfortable" is not.
6. **Take everything offline.** Give a contact route (phone, email, practice manager's name) and stop.
7. **Don't use the reviewer's name.** Using it, combined with the reply, ties a named person to the practice. Open without a name.

## Writing within the rules

**Positive reviews.** Thank them for the kind words, and pass thanks to the team or a named clinician only in general terms: "We'll share your kind words with Dr. Patel and the team." Naming the clinician the reviewer named is generally acceptable because it says nothing about the reviewer's care. Some practices prefer to avoid even that; follow the user's preference.

**Wait times, scheduling, front desk.** Speak to the practice's general approach: "We work hard to keep to schedule, and we know waiting is frustrating."

**Billing and insurance complaints.** Explain policy in general terms only: "Our billing team is happy to walk through any statement. Please call [phone]." Never mention the reviewer's account.

**Bedside manner and communication.** Acknowledge that feeling unheard matters. Invite a direct conversation with the practice manager.

**Unhappy outcomes or clinical complaints.** Don't discuss, defend, or explain the clinical side. One line of concern, one line with a direct contact. Owner note: follow up through the practice's complaint process.

**Clinical claims.** Never promise outcomes ("pain-free," "guaranteed results") and never give medical advice in a reply.

**Escalate:**
- Claims of injury, infection, misdiagnosis, malpractice, or a legal threat.
- Anything about staff behaviour that sounds like harassment or discrimination.
- Draft a short neutral holding reply with a direct contact. Owner note: route to the practice manager and the practice's compliance or legal process before replying publicly.

**Flag:** Reviews that name other patients, share someone else's health information, or contain threats. Suggest reporting from the Business Profile.

## Tone

Calm, kind, professional. Warm without being chatty. Short. The next patient reading should come away thinking "they care and they're careful."

## If review-reply-core isn't installed

- Tag each review Thank, Recover, Escalate, or Flag (likely breaks Google policy, suggest reporting instead of replying).
- Reply in the reviewer's language. Thank in 1 to 3 sentences, Recover in 2 to 5.
- Vary openers. Never trade discounts for review changes, never argue in public.
- Output a block per review: name, stars, tag, reply, optional owner note.
