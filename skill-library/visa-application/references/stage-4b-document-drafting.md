# Stage 4b — Document Drafting Protocol

## Master rule

**Every fact comes from user input.** Anything not stated by the user does **not** appear in the draft. Missing fields are marked `【NEEDS USER INPUT: xxx】`.

After each draft, tell the user:
- This is a draft
- Please review word by word — flag any factual error and I will rewrite
- Once approved, **you** print / convert to PDF / sign (the Skill never signs)
- All `【NEEDS USER INPUT: xxx】` markers must be cleared before signing

---

## Generic workflow

For each draft:

1. The user names which document to draft (e.g., "invitation letter")
2. Read this file; locate the matching "required-facts list" and "template structure"
3. If a template isn't covered (rare) → `WebSearch` 2–3 authoritative samples and extract the common structure. **Even then, only fill in user-provided facts.**
4. Use `AskUserQuestion` to ask 3–4 fact questions per round (avoid asking too many at once). Iterate until the required-facts list is complete
5. If information is missing → ask. Never "infer plausibly".
6. Generate the draft (the official language of the destination, or bilingual where conventionally accepted; for mainland-China applicants applying to developed countries, English is usually the default)
7. Save to the matching bucket: `02-recommended/{doc-name}-draft-v{n}.md`
8. Output the "review word-by-word + clear all placeholders" reminder
9. User asks for changes → produce v{n+1}, overwriting the previous version

---

## Required-facts lists (per document)

### 1. Invitation letter

**Use cases**: visiting family, business, academic visit

**Required facts**:
- **Inviter**
  - Full name (in original script + romanised)
  - Nationality / residency status (citizen, PR, specific temp visa)
  - Date of birth, passport / ID / residence-card number
  - Local residence address (precise to unit number)
  - Phone + email
  - Current occupation / employer / years employed
  - Annual income (write the number the user gave, **without modification**)
- **Applicant** (generally inherited from Stage 1, but **confirm spelling with the user**)
  - Full name (original + romanised) + passport number
  - Date of birth + nationality
- **Relationship**
  - Specific relationship (parent / spouse / child / sibling / paternal cousin / friend, etc.) — fuzziness like "relative" is not acceptable
  - When the relationship was established (if friendship, how long known)
  - Blood vs in-law (affects relationship-evidence requirements)
- **Invitation period**
  - Start and end dates (precise to the day)
  - Total days
- **Hosting arrangements**
  - Accommodation (at inviter's home / inviter-booked hotel / applicant's own arrangements)
  - Financial sponsorship (which costs covered by whom: airfare, visa fee, daily expenses, medical insurance) — numbers no greater than what the user provided, no less either
- **Local guarantee (optional, depending on visa class)**
  - Whether the inviter guarantees on-time departure
- **Inviter's signature placement and date**

**Template structure**:
```
[Inviter's address]                                    [Date]

[Embassy / Visa office name]
[Embassy address]

Re: Letter of Invitation for [Applicant full name], Passport No. [...]

To Whom It May Concern,

I, [Inviter full name], holder of [passport / PR / citizenship doc] No. [...],
residing at [full address], hereby invite my [relationship] [Applicant name]
to visit me in [country] from [start date] to [end date].

[Paragraph 1: relationship origin and closeness — only user-provided facts]
[Paragraph 2: purpose of invitation and planned activities — only user-provided facts]
[Paragraph 3: hosting and financial arrangements — only user-provided facts]
[Paragraph 4: undertaking that the applicant will return on time, plus willingness
 to cooperate with visa enquiries]

Should you require any further information, please do not hesitate to contact me
at [phone] or [email].

Sincerely,

___________________________
[Inviter full name]
[Date]

[【NEEDS USER INPUT: attachment list — copies of inviter's passport / PR card,
 residence proof, etc.】]
```

---

### 2. Cover letter

**Use case**: every visa class, especially when "applicant profile and destination" is not an obvious match and proactive clarification helps.

**Required facts**:
- Applicant's current personal / family / employment situation (user's own wording)
- Purpose of trip (user's wording, no inflation)
- Itinerary plan (where it overlaps the itinerary statement, the cover letter can reference rather than repeat)
- Source of funds (self-funded / inviter-sponsored / partial)
- Ties to home (marriage, dependants, parents, property, employer)
- Any "appears risky" item, addressed honestly (e.g., recent job change, freelance, first time abroad), with the reason why it doesn't compromise return intent
- If applicable, an explicit statement that there are no prior refusals or overstays *in any country* (only when true)

**Template structure**:
```
[Applicant address]                              [Date]

[Embassy / Visa office name]

Re: Visa Application Cover Letter — [Applicant name], Passport No. [...]

Dear Visa Officer,

I am writing to support my application for [visa subclass]. Below is my background,
the purpose of my trip, and the reasons I will return to my home country as planned.

**About me**
[Paragraph based on user-provided facts only]

**Purpose of trip**
[Paragraph based on user-provided facts only]

**Funding**
[Paragraph based on user-provided facts only]

**Ties to my home country**
[Paragraph based on user-provided facts only]

[If applicable: address any potentially weak point honestly, NOT defensively]

[If true: I have no prior visa rejections or overstay records in any country.]

I have prepared all required and supporting documents, attached for your review.
Thank you for your time and consideration.

Sincerely,

___________________________
[Applicant name]
```

---

### 3. Travel itinerary statement

**Required facts**:
- Entry and exit dates
- Per day: city / accommodation (which hotel, address, confirmation number if any) / main activity / mode of transport
- Inter-city transit (flight number / train / car / bus)

**Notes**:
- The itinerary should be "credible" — consistent with the applicant's budget / interests / leave from work
- **Do not invent attractions for the user.** If the user only said "5 days in Tokyo", do not auto-fill "Sensoji Temple, Tokyo Tower, Disneyland".
- Missing detail → ask: "What's your main plan for these 5 days — sightseeing, shopping, exhibitions, or visiting friends?"

**Template structure**:
```
| Date | City | Accommodation | Main activity | Transport |
|---|---|---|---|---|
| 2026-XX-XX (Day 1) | Tokyo | 【NEEDS USER INPUT: hotel name + confirmation number】 | Arrive at Narita | NH123 |
| ... | ... | ... | ... | ... |
```

---

### 4. Statement of funds

**Required facts**:
- Each source of funds (salary / spouse's income / parental support / inviter sponsorship), with amounts
- Allocation (airfare / accommodation / meals / shopping / contingency)
- Currently available balance (must reconcile with bank statements)

**Forbidden**:
- Writing "approximately 60,000" when the user said "50,000"
- Inventing the allocation breakdown (if the user only said "enough", ask what specifically they intend to spend on)

---

### 5. Statement of relationship

**Use case**: visiting-family visas where the relationship is not direct (distant relative, friend)

**Required facts**:
- How the relationship started (when, where, through whom)
- History of contact (frequency, modes, shared experiences)
- Current contact channels and frequency
- Existing relationship evidence (joint photos, prior invitations, gifts, money transfers)

**This must be truthful** — visa officers scrutinise this most. Vagueness or exaggeration backfires.

---

## Completion checklist

After each draft, self-check:

- [ ] Every name, address, number, date, and amount in the draft came from an explicit user answer in the Q&A?
- [ ] No "plausibly inferred" details (attractions, income, relationship character)?
- [ ] All missing fields marked with `【NEEDS USER INPUT: xxx】`?
- [ ] User facts are reproduced verbatim, not amplified / softened / rounded?
- [ ] Closing reminder told the user: review word-by-word, clear all placeholders, sign yourself?

Finally, grep the generated content to ensure no unmarked placeholders remain.
