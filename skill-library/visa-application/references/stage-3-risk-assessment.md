# Stage 3 — Risk Assessment Framework

## Goal

Evaluate "this applicant" applying for "this visa". Output: difficulty score + DIY-vs-agent-vs-lawyer recommendation + fees / timeline estimate.

---

## Dimensions to assess (collect via AskUserQuestion)

### Dimension A — Financial standing
- Monthly income (in RMB or local currency)
- Major assets (property, vehicles, savings, equities)
- Years of employment + employer type (civil service / state-owned / multinational / private / individual / freelance)
- Savings history (current vs term, ≥ 6 months of statements available?)

**Scoring hints**:
- High: stable employer ≥ 3 years + monthly income covers ≥ 3× trip cost + healthy ≥ 6-month statements + property
- Medium: stable income but single asset class, or recent job change
- Low: no fixed employment / freelance / unstable cash flow / large unexplained recent deposits

### Dimension B — Travel history
- Visas previously held (especially developed countries: US/CA/UK/AU/NZ/Schengen/JP)
- Returned home on schedule? Any overstay records?
- Any refusals from any country?

**Scoring hints**:
- High: previously held US/CA/UK/AU/NZ/Schengen/JP and returned on time
- Medium: only short-haul records (e.g., Southeast Asia)
- Low: blank passport (no visas anywhere) / prior refusals / prior overstays or violations

### Dimension C — Ties to home
- Marital status, dependants
- Parents' situation and proximity
- Property / vehicles owned
- Employer pull (civil service or senior listed-company role = strong; freelance = weak)

**Scoring hints**:
- High: married + dependants + parents in home country + property + stable employer
- Medium: single but other ties intact
- Low: single + no property + freelance + parents also abroad

### Dimension D — Application clarity
- Inviter's information completeness (visiting-family / business)
- Itinerary specificity (cities, accommodation, transport)
- Fit between purpose and applicant profile (e.g., a junior office worker applying for a 30-day US trip — combine with A and D)

### Dimension E — Hard risk flags (any hit = ⚠)
- Prior refusal (any country, any visa)
- Prior overstay
- Prior misrepresentation in any application
- Sensitive occupation (media, military, certain government roles, sensitive technology) — depending on country
- Stay duration approaching upper limit / multi-entry purpose unclear

---

## Scoring algorithm (coarse-grained)

Don't quote precise numbers. Use three buckets:

| Tier | Meaning |
|---|---|
| 🟢 **Low difficulty** | A/B/C all medium-or-better; E clean. DIY fully viable. |
| 🟡 **Medium difficulty** | One dimension is weak (e.g., blank passport) but others are reinforceable. DIY viable with careful preparation. |
| 🔴 **High difficulty** | Multiple weak dimensions / E hit / large gap between income and destination cost-of-living. Agent or lawyer recommended. |

---

## Agent / lawyer decision tree

```
┌─ Any E hit (refusal / overstay / sensitive occupation)?
│   ├─ Yes + criminal or major violation → strongly recommend a licensed immigration lawyer
│   └─ Yes + simple prior refusal → recommend an agent (with refusal-reapplication experience)
│
├─ High difficulty and the user has no relevant experience? → recommend an agent
│
├─ Medium difficulty but the user has time and patience? → DIY + reinforce weak dimensions
│
└─ Low difficulty? → DIY fully viable
```

---

## Fees / timeline / special-requirement estimate

Build on the Stage 2 research output:

```markdown
## Assessment

**Difficulty**: 🟡 Medium

**Risk points**:
1. Blank passport (no developed-country visa history) — moderate risk
2. Freelance status — narrative on home-country ties needs reinforcement
3. Inviter is in-country but only known for 1 year — relationship authenticity needs supplemental evidence

**Recommendation**: DIY viable, conditional on:
- Inviter providing additional relationship evidence (joint photos, chat history, prior gifts / interactions)
- Itinerary built around primary attractions to look credible
- Cover letter actively explaining freelance income stability + history of project contracts

**Estimates**:
- Official fee: AUD $190 [source: ..., fetched 2026-04-29]
- Third-party costs: medical (if needed) ~RMB 800–1,500; translation / notarization ~RMB 300–800; scanning / shipping ~RMB 0–200
- Total budget: ~RMB 1,500–3,000 (excluding agent fees)
- Processing time: 30–56 days (75th / 90th percentile) [source: ...]

**Special requirements**:
- Medical for applicants ≥ 60 (your current age ✓ not required)
- No interview required
- No appointment required (online submission)
```

---

## User confirmation

After output, give the user a decision point:

> Above is my assessment of this application's difficulty. Please confirm:
> 1. Do the risk points match your actual situation? Anything missing?
> 2. Are you leaning DIY or considering an agent?
> 3. If DIY, shall we proceed to the materials checklist (Stage 4)?

User confirms → Stage 4.

If the user opts for an agent → provide guidance on how to choose one (licensing, case history, contract terms), but **the Skill workflow ends here**.
