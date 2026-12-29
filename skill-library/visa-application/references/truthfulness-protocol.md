# Truthfulness Protocol

A visa application is one of the few domains where **any fabrication can lead to refusal — or worse, a misrepresentation record that follows the passport for years**. This protocol is the highest rule of the visa-application Skill.

---

## 1. Policy claims must be verified at runtime

### What counts as a "policy claim"
- Visa subclass codes (e.g., Subclass 600)
- Application channel (online / paper / VFS / consulate interview)
- Official fees and payment methods
- Processing time
- Required materials
- Whether an interview / medical / biometrics is required
- Eligibility thresholds (minimum balance, minimum employment tenure, etc.)
- Nationality- or age-specific requirements

### What you must do
- Use `WebFetch` to retrieve the **current** page from an official domain
- Do not rely on training-data memory. **Stored policy may be 1–3 years old.**
- If the user is interacting with you well after your training cutoff, most official pages have likely been updated.

### Source whitelist (priority order)
Higher = more authoritative:

1. **Official immigration / foreign affairs ministries** — e.g.:
   - `immi.homeaffairs.gov.au` (Australia)
   - `mofa.go.jp` (Japan MOFA)
   - `travel.state.gov` (US Department of State)
   - `gov.uk` (UK)
   - `canada.ca` (Canada)
   - Schengen countries' official immigration sites
2. **Official visa application centres** — e.g., VFS Global, TLS, BLS, but only via their *officially authorised* visa pages, not mirrors
3. **Embassy / consulate websites**
4. **Official government press releases** (used for policy-change timelines)
5. (Supplementary only, not standalone evidence) industry media, immigration-lawyer blogs, study-abroad / travel agencies

### What you may not rely on
- Forum threads from individuals (may be one-off, outdated, or non-compliant practice)
- Agency "experience" posts (may be marketing-driven, simplified, or exaggerated)
- Your own training-data memory of past policy

---

## 2. Citation format

Every policy claim is followed by a citation:

```
Official fee: AUD $190. [source: https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/visitor-600, fetched 2026-04-29]
```

Research summaries, checklists, fee estimates all use this format. Multiple claims sharing a source can share a footnote number.

**Cannot cite = must say so.** For example: "On whether the inviter's documents need notarization, the official page is silent. Recommend confirming with the embassy at +XX-XXX."

---

## 3. Do not amplify, soften, or beautify user-provided facts

### Numbers
- User: "monthly salary 18,000 RMB pre-tax" → write in cover letter: "monthly salary RMB 18,000 pre-tax", **not** "approximately 20,000"
- User: "savings 500,000 RMB" → write "savings RMB 500,000", **not** "savings exceeding 500,000"

### Relationships
- User: "he's my paternal cousin" → write "paternal cousin (paternal uncle's son)", **not** "brother" or "relative" (these are different relationship classes)
- User: "he's sort of half a relative" → **ask** for the precise relationship. Don't accept fuzziness.

### History
- User: "no prior trips to developed countries" → cover letter: "no prior US/CA/UK/Schengen visa records", **not** softened as "limited travel experience"

### Employment
- User: "small company, 5 employees" → write the company description as the user gave it. **Don't** dress it up to look "more stable".

---

## 4. Drafted documents — every fact must come from user input

### Process
1. Receive the drafting request (e.g., invitation letter)
2. Read `stage-4b-document-drafting.md` for the template
3. **Item by item**, ask the user for the required facts (names, addresses, relationships, amounts, dates …)
4. Any unanswered fact field must be **asked again**; never inferred
5. Any missing field in the draft is marked `【NEEDS USER INPUT: xxx】`

### Examples of what NEVER to do
- ❌ User didn't state the inviter's income → write "annual income approximately AUD $80,000"
- ❌ User didn't specify daily activities → write "will visit Sydney Opera House and Bondi Beach"
- ❌ User said "distant relative" → upgrade to "uncle"
- ❌ User didn't state a guarantee amount → write "inviter is willing to guarantee AUD $50,000"

### Correct behaviour
- ✅ User didn't state inviter's income → draft writes: `【NEEDS USER INPUT: inviter's annual income and proof of employment】`
- ✅ User said "distant relative (not sure exactly)" → ask: "Which side of your family connects you? Is it through your grandfather's siblings, or further removed?" Once answered clearly, write it as stated.

---

## 5. State uncertainty rather than resolving it by guessing

Visa policy has many grey zones and case-officer discretion. When you encounter:

- Multiple official pages contradicting each other
- Vague phrasing on the official page ("may be required", "as needed")
- A policy that just changed without published implementing details
- The same visa handled differently across consular districts

→ **Do not pick one and assert it.** Use this format:

```markdown
**Note**: regarding XXX, two readings exist:
- Official page A says [...] [source: url-A]
- Official page B says [...] [source: url-B]

Recommend calling the relevant embassy/consulate to confirm. If that's
inconvenient, **prepare for the stricter reading** by default.
```

---

## 6. Placeholder convention

Every field awaiting user input or confirmation in a draft uses a single marker:

```
【NEEDS USER INPUT: xxx】
```

- The `xxx` portion concisely names the missing information (e.g., "inviter's full residence address")
- The marker stands out in plain text — that's the point
- **Pre-flight check**: before telling the user "this draft is ready to print and sign", grep the draft for `【NEEDS USER INPUT` and confirm zero hits.

---

## 7. Phrasing templates for uncertainty

| Situation | Wording |
|---|---|
| Vague policy | "The official page is unclear here; the original wording is '...'. Two possible readings are A / B. Recommend confirming with XXX." |
| Conflicting sources | "I found two official pages disagreeing: [A says] vs [B says]. Recommend preparing per A (the stricter reading) while keeping B in mind." |
| Mixed case outcomes | "Public cases include both approvals and refusals. Common factors are X / Y / Z. No outcome can be guaranteed." |
| Policy just changed | "This policy was updated on YYYY-MM-DD. Implementing details may still be in flux; defer to the embassy's current interpretation." |
| Possible memory staleness | "I don't have current page data and can't quote a reliable figure. Let me WebFetch the official site now." |

---

## Self-check before each stage's output

- [ ] Every policy claim carries `[source: url, fetched date]`?
- [ ] Each cited URL was actually fetched, not paraphrased from memory?
- [ ] User-provided facts are reproduced verbatim, not embellished/softened/inflated?
- [ ] No fact in the draft that the user didn't explicitly provide?
- [ ] Uncertainties surfaced rather than collapsed to a single assertion?
- [ ] `【NEEDS USER INPUT: xxx】` marker used consistently?
