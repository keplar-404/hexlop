# Verdict Report Structure

Filename: `<address-slug>-analysis-<YYYY-MM-DD>.md`

1. **Header**: address, list, DOM + price history, core facts verified? (yes/no +
   discrepancies), and how each field was sourced (Read / Inferred / Missing) when
   the input was a screenshot or PDF.
2. **Bottom line**: verdict + confidence pasted VERBATIM from
   `scripts/verdict.py` (gates listed), then the recommended bid with the clearing
   band it came from + the one-sentence why. Any disagreement appears as a labeled
   OVERRIDE block under the script output, never instead of it.
3. **Delta since last analysis** (only when a prior analysis of this address
   exists): what changed — price, DOM, disclosures, market — and whether the prior
   verdict still holds. Omit the section otherwise.
4. **Fit screen**: geography tier, must-haves pass/fail, budget vs ceiling. Failures
   are recorded and weighted; they are never a reason to stop the analysis.
5. **Square footage reconciliation**: every source and the figure it states, the
   verified above-grade number and how it was established, below-grade area and the
   rate applied to it, plus the sensitivity table from `clearing_price.py` showing
   indicated value at each figure in circulation. If the auction flag differs across
   those rows, say so explicitly.
6. **Clearing-price analysis**: script output verbatim + comp table with tier (A/B),
   source_type, and dates + qualitative adjustments (condition anchor, lot, permits).
7. **Market climate read**: 3-5 sentences per `references/market-climate.md`, named
   signals with dates, ending in the buyer-pool call (stronger / weaker / holding)
   and the offer adjustment stated in dollars and basis points.
8. **Financing**: script outputs in the user's preferred mode; rates with quote
   dates; insurance flagged UNVERIFIED until a binding quote exists.
9. **Affordability**: cash to close, EMD staging, post-close liquid vs floor,
   deployable vs net worth (both numbers).
10. **Values scorecard**: the user's own 4-6 values, scored with evidence.
11. **Tactical checklist**: from their must-haves; every Unknown becomes an action item.
12. **Disclosure findings and repair ledger** (when documents exist): tiered
    findings, quantified repair total with the tier distribution, cosmetic vs
    deferred-maintenance split, what was never inspected, and which reports are
    missing.
13. **Top 3 risks** with mitigations. Insurance is dealbreaker-class until quoted.
14. **Tradeoff ledger**: one line per accepted tradeoff the profile creates
    (e.g., "Tier 2 geography accepted in exchange for $X/mo school optionality"),
    echoed from the verdict run so the family sees what they're trading in writing.
15. **Negotiation plan**: preempt vs offer date, escalation authorization,
    contingency posture, the three mechanics check (rolling expiration;
    pre-approval letter at or above the offer price; addendum contains every
    custom term), confidentiality line (ceiling stays out of writing).
16. **48-hour action items**, owner-assigned (user / partner / agent / lender /
    advisor). Every checklist Unknown appears here as a question for someone
    specific.
17. **What would change the verdict**: the specific findings or events that would
    flip Go to No-Go or the reverse. This forces honest uncertainty; do not skip it
    because the call feels obvious.
18. **Decision journal**: what was decided, the ceiling, the reasoning, dated. After
    the house closes out, add the actual clearing price and the post-mortem root
    cause. This block is the most valuable artifact; never skip it.
19. **Data quality**: every source + date; STALE flags; what would raise confidence.
20. One-line non-advice reminder.
