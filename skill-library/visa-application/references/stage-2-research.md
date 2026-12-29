# Stage 2 — Research Methodology

## Goal

For the visa subclass locked in Stage 1, produce a research summary **grounded entirely in officially-sourced material fetched in this session**.

---

## The 6 categories you must verify

| Category | What you must learn | Source priority |
|---|---|---|
| **Official policy page** | Current rules, eligibility | Immigration ministry `.gov` > embassy site |
| **Policy updates** | Changes within last 12 months | Official news / updates section + government press releases |
| **Application channel** | Online / paper / VFS / consulate interview | Official "How to apply" |
| **Official fee** | Current amount + payment method | Official fees page |
| **Processing time** | Median / 75th / 90th percentile | Official processing-times page |
| **Refusal risk** | Publicly reported common refusal reasons | Immigration annual reports / reputable lawyer blogs (supplementary) |

---

## Search query templates

For each visa subclass, run variants of these:

```
"<visa subclass name>" site:<official domain>
"<visa subclass>" requirements 2026
"<visa subclass>" processing time
"<visa subclass>" fees current
"<visa subclass>" recent changes 2026
"<visa subclass>" rejection reasons
"<destination> visa" refusal cases 2026
```

For Australia Subclass 600 the queries become:
- `"Subclass 600 Visitor" site:immi.homeaffairs.gov.au`
- `"Subclass 600" processing times 2026`
- `"Subclass 600" tourist stream requirements 2026`
- `"600 visa" rejection reasons China applicant`

---

## Source whitelist (refuse anything else)

### Tier 1 (primary, directly trusted)
- **Australia**: `immi.homeaffairs.gov.au`, `homeaffairs.gov.au`
- **Japan**: `mofa.go.jp`, `vfsglobal.com/en/individuals/visit-japan.html` (official VFS Japan)
- **USA**: `travel.state.gov`, `ustraveldocs.com`
- **UK**: `gov.uk/browse/visas-immigration`
- **Canada**: `canada.ca/en/immigration-refugees-citizenship`
- **Schengen (per-country official)**: e.g., France `france-visas.gouv.fr`, Germany `auswaertiges-amt.de`, Italy `vistoperitalia.esteri.it`
- **New Zealand**: `immigration.govt.nz`
- **Singapore**: `ica.gov.sg`
- **Korea**: `hikorea.go.kr`

### Tier 2 (supplementary)
- Embassies / consulates (verify it's the official site, not a mirror)
- Official application centres (VFS Global, TLS, BLS, CIBT, CKGS)
- Government press releases (e.g., Home Affairs media releases)

### Tier 3 (signal only — never standalone evidence)
- Major immigration law firm blogs (watch for advertising bias)
- Recent posts on mainstream travel forums (≤ 6 months old, used as "user experience" reference only)

### Refuse to use
- Personal blogs / forum threads / agency "experience sharing" (uncontrolled provenance, may be outdated, may carry marketing motive)
- Any non-official "policy summary" page (unverifiable origin)

---

## WebFetch in practice

For each Tier 1 link, use `WebFetch` to retrieve the actual page (don't infer from titles), with a prompt like:

```
Extract from this page: (1) eligibility requirements; (2) document checklist;
(3) fees; (4) processing time; (5) where and how to apply; (6) any recent
changes mentioned. Return verbatim quotes for fees and requirements. Do not
paraphrase fees or numbers.
```

Preserve URLs and fetch dates next to every key data point.

---

## Research summary template

Use this format when reporting back to the user. Every claim is followed by its citation:

```markdown
# Visa Research Brief

## Basics
- Visa: Australia Subclass 600 Visitor – Tourist stream
- Application channel: online (ImmiAccount) [source: <url>, fetched 2026-04-29]
- Official fee: AUD $190 [source: <url>, fetched 2026-04-29]
- Processing time: 75% within 30 days, 90% within 56 days [source: <url>, fetched 2026-04-29]
- Interview required: typically no [source: <url>, fetched 2026-04-29]
- Medical required: case-dependent; required for applicants ≥ 60 or with medical history [source: <url>, fetched 2026-04-29]

## Eligibility
- Must demonstrate Genuine Temporary Entrant intent
- Sufficient funds
- Strong ties to home (return ties)
- Health and Character requirements
[source: <url>]

## Required materials (per immigration website)
1. Valid passport (at least 6 months remaining)
2. ...
[source: <url>, fetched 2026-04-29]

## Policy updates within last 12 months
- 2026-02-XX: processing time extended to ... [source: <government press release url>]
- 2025-XX-XX: application fee raised to AUD $190 [source: <url>]

## Common refusal reasons (from public cases / official reports)
1. **Insufficient GTE** — itinerary / funds / ties not credible
2. **Insufficient or unclear-source funds**
3. **Undisclosed prior refusals or overstay**
4. **Inviter document defects** (visiting-family scenarios)
[source: <url>]

## ⚠ Items not yet verified
- "Whether mainland China household-registration applicants need a translated 户口本" — not specified on the official site
  → **Recommend**: call the visa application centre at +86-XXX to confirm

---

## Validity
This brief is based on sources fetched 2026-04-29. Visa policy can change at
any time; re-check the official site immediately before submission.
```

---

## Completion criterion

User says "this all makes sense, no questions" → proceed to Stage 3.

If the user asks about an item not yet verified → keep using `WebFetch` to fill the gap. **Don't answer from memory.**
