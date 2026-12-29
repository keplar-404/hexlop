# Stage 6 Mode A — Manual Guidance + Screenshot Verification

## Goal

Walk the user through online submission in their own browser. The Skill provides step-by-step guidance; the user operates and shares screenshots; the Skill uses image recognition to verify what was filled.

---

## When to use this mode

- The user does not have the Claude in Chrome extension
- The user prefers full manual control
- The flow involves login state, two-factor auth, or other browser-automation-hostile elements
- Payment is involved (always recommend manual for any payment step)

---

## Stage breakdown

Decompose the official submission flow into atomic steps. Typically:

1. **Account registration / login**
2. **Create new application (select visa subclass)**
3. **Applicant basic info page**
4. **Contact info page**
5. **Passport and identity page**
6. **Itinerary page (entry date, length of stay, summary)**
7. **Funds / sponsorship page**
8. **Inviter info page (visiting family / business)**
9. **Travel history / refusal-history declaration page**
10. **Character declaration page**
11. **Upload supporting documents**
12. **Payment**
13. **Final review + submit**

The exact step count depends on the visa class. **Stage 2's "application channel" page is the navigation anchor** — re-`WebFetch` it if you're unsure of the current flow.

---

## Standard format per step

```markdown
### Step X / N: {step name}

**Action**:
1. Click `{button label}` on the page
2. In the `{field name}` field, enter: {specific value drawn from the applicant's source materials, with reference}
3. ...

**Source material**: this step's information comes from your passport bio page / employment letter / invitation letter

**Easy mistakes**:
- Romanised name must match the passport machine-readable zone (not Pinyin from Chinese)
- Date format on this page is {DD/MM/YYYY vs MM/DD/YYYY based on the actual screenshot}

**When done**: please screenshot the entire page (showing the filled state) and send it to me. I'll verify.
```

---

## Screenshot verification protocol

### When the user sends a screenshot

1. Use image recognition to read the page content
2. Field by field, compare each visible field's value against its source in the applicant's materials
3. Output the verification result:

```markdown
✅ Romanised name: ZHANG SAN — matches passport MRZ
✅ Date of birth: 1990-05-15 — matches passport
⚠️ Passport number: E12345678 — you typed E12345878. The 6th character
    should be 4, not 8. Please correct.
❌ Place of issue: BEIJING — this required field is blank
ℹ️ Note: a yellow exclamation in the bottom-right reads "address line
    exceeds length limit" — please trim to 80 characters.
```

If errors are found → wait for the user to correct → ask for a fresh screenshot.

### Mandatory-screenshot pages

These pages **must** be screenshot-verified, no skipping:

| Page | Why |
|---|---|
| Personal info | A wrong name / passport / DoB will appear on the issued visa label |
| Itinerary | Entry / stay dates affect visa validity |
| Travel history | A missed refusal / overstay disclosure is a lifetime visa risk |
| Character declaration | Wrong checkbox = misrepresentation |
| Upload confirmation | Uploading the wrong file is worse than missing one |
| **Final review** | End-to-end consistency check before submission |

---

## Final review — end-to-end consistency check

The final review page is where everything must be cross-checked against source materials:

```markdown
## Pre-submission verification

Cross-checking key fields against your prepared materials:

| Field | System value | Source-material value | Match? |
|---|---|---|---|
| Romanised name | ZHANG SAN | Passport MRZ ZHANG SAN | ✅ |
| Date of birth | 1990-05-15 | Passport 1990-05-15 | ✅ |
| Passport number | E12345678 | Passport E12345678 | ✅ |
| Entry date | 2026-07-15 | Itinerary 2026-07-15 / flight 2026-07-15 | ✅ |
| Exit date | 2026-07-29 | Itinerary 2026-07-29 / flight 2026-07-29 | ✅ |
| Inviter name | LI SI | Invitation letter LI SI | ✅ |
| Inviter address | 12 Smith St, Sydney NSW 2000 | Invitation letter same | ✅ |
| Funds amount | AUD 5,000 | Cover letter / bank balance | ✅ |

**All fields consistent.** You may proceed.

⚠️ Note: certain fields (name, passport number) cannot be edited after
submission. Please give the page one more look yourself, then click
"Submit" — **you** click it, not me.
```

If anything mismatches → **do not allow submission**; have the user go back and fix.

---

## Payment

At the payment page, the Skill provides instructions but does **not** participate in the input itself:

```
You're about to enter the payment page. Please handle this part yourself:
- Have your payment method ready (credit / debit card; some countries
  accept Alipay / WeChat Pay)
- Confirm the displayed amount matches the official fee from Stage 2: {amount}
- Screenshot the payment confirmation for your own records (no need to
  send it to me — your card details are private)
- After payment, the page will return to a confirmation screen — please
  screenshot that one and send it to me for the final consistency check.
```

**The Skill never persists** the user's payment information.

---

## After submission

Once submission succeeds:

1. Have the user screenshot the confirmation page (with reference / case number)
2. Save it under `submission/confirmation-{date}.png`
3. Tell the user:
   - What the case number is and where to track status
   - Expected processing time (re-stating the Stage 2 figure)
   - What to do if the embassy requests additional documents or an interview
4. **End the Skill workflow** — case-status checks during processing are not in scope

---

## Emergencies

If the user gets stuck on a step ("button doesn't respond / error / system refuses to continue"):

1. Have the user screenshot the full page (URL bar + error included)
2. Use image recognition to read the error text
3. `WebSearch` for the specific error message (more reliable than guessing)
4. If nothing turns up → recommend contacting the official help desk; provide the official contact details (from the Stage 2 fetch)
