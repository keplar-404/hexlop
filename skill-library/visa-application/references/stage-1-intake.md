# Stage 1 — Intake Questionnaire

## Goal

Lock down the exact visa subclass with as few questions as possible. Output should look like:
- "Australia Subclass 600 Visitor – Tourist stream (90-day single entry)"
- "Japan 短期滞在 観光 (90-day single entry)"
- "USA B-1/B-2 (tourism / business, 10-year multiple entry)"
- "Schengen Type C short-stay – France consular district (tourism, 30 days)"

---

## Core questions (use AskUserQuestion to ask 3–5 in one batch)

### 1. Destination + applicant nationality
The two most important variables. "Mainland Chinese passport applying for Australia" and "BNO-holder applying for Australia" can have completely different rules.

**How to ask**:
- Destination country?
- What passport / status does the applicant hold? (Mainland China, Hong Kong SAR, Taiwan, BNO, other)

### 2. Purpose (single choice)
- Tourism
- Visiting family / friends
- Business (meetings, negotiations — no employment relationship)
- Study (short-term language / exchange / formal study)
- Work
- Transit
- Other (follow up)

### 3. Duration + entry type
- Single vs multiple entry
- Total stay (longest single stay / annual aggregate)
- This determines short-stay vs long-stay categories

### 4. First-time application / refusal history
- First time / previously got the same / previously got a different category
- Any refusals from any country (not only the destination) — refusal history is a high-risk factor

### 5. (Conditional) special situations
Only ask when relevant:
- Accompanying family (spouse / children) — affects materials
- In-country inviter (visiting family / business) — affects whether an invitation letter is needed
- Sensitive occupation (media, military, government, sensitive industries) — some countries have additional vetting
- Applicant age (minors and elderly applicants need different supporting docs)

---

## Output format

Once answers are in, give the user an explicit confirmation:

```markdown
Based on your answers, you are applying for:

**Destination**: Australia
**Visa**: Subclass 600 Visitor – Tourist stream
**Profile**: single entry, 30-day stay
**Applicant**: Mainland Chinese passport, first-time applicant, no refusal history

Please confirm. If anything is off, let me know and I'll correct it.
```

User confirms → Stage 2.

---

## Common ambiguities and how to disambiguate

| User wording | Ambiguity | Follow-up |
|---|---|---|
| "I want to go to Japan" | Tourism vs visiting family vs short study | "Pure sightseeing, or visiting relatives / friends in Japan?" |
| "My wife is coming to Australia to find me" | Visitor vs partner (migration) | "Are you a citizen / PR or on a temporary visa? Is she visiting briefly or relocating?" |
| "Company is sending me to the US for three months" | B-1 vs L-1 vs H-1B | "Just attending meetings / training, or actually performing employment duties locally? Who pays your salary?" |
| "Child is going to study in the UK" | Child Student vs Standard Visitor | "How long is the course? Is the school a registered Tier 4 sponsor?" |

When ambiguous → ask one more question. Don't guess.
