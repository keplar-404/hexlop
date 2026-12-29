#!/usr/bin/env python3
"""Verdict engine: converts scored inputs into GO / CONDITIONAL GO / NO-GO using
the USER'S OWN decision rules from profile/financials.md. Every verdict lists the
exact gates that fired. The model may override a verdict in the report, but only
labeled OVERRIDE with a written reason — silent overrides are a bug.

Usage:
  python3 verdict.py \
    --values-score 7.7 --values-threshold 7.5 \
    --musthave-fails 0 --musthave-policy conditional \
    --floor-margin 241538 --min-floor-margin 100000 \
    --insurance unbound \
    --clearing-center 1926327 --ceiling 2000000 \
    --unknowns 4 --comps-n 7 \
    --sqft-verified                # above-grade sqft reconciled; omitting = gate
    --disclosures reviewed         # reviewed | partial | not-received
    --permits clear                # clear | open-items | unchecked
    --dealbreaker "..."            # repeatable; any one forces NO-GO
    --tradeoff "Tier 2 schools accepted for +$X/mo optionality"   # repeatable, echoed
    --stale                        # financials >30 days old

The evidence flags fail CLOSED on purpose: an analysis that has not reconciled
square footage, read the disclosures, or checked permits cannot produce a clean
GO, because the number it is defending was set before the documents were in hand.
"""
import argparse

p = argparse.ArgumentParser()
p.add_argument("--values-score", type=float, required=True)
p.add_argument("--values-threshold", type=float, required=True,
               help="user's own Go bar from profile decision rules")
p.add_argument("--values-soft-band", type=float, default=0.5,
               help="within this much below threshold = Conditional, not No-Go")
p.add_argument("--musthave-fails", type=int, default=0)
p.add_argument("--musthave-policy", choices=["auto-nogo", "conditional"],
               default="auto-nogo")
p.add_argument("--floor-margin", type=float, required=True,
               help="post-close liquid minus reserve floor, from affordability.py")
p.add_argument("--min-floor-margin", type=float, default=0.0,
               help="user's comfort margin above the floor")
p.add_argument("--insurance", choices=["bound", "unbound", "declined"],
               required=True)
p.add_argument("--clearing-center", type=float)
p.add_argument("--ceiling", type=float)
p.add_argument("--unknowns", type=int, default=0)
p.add_argument("--unknowns-limit", type=int, default=5)
p.add_argument("--comps-n", type=int, default=0)
p.add_argument("--sqft-verified", action="store_true",
               help="above-grade square footage reconciled across sources "
                    "(rule zero); omit and the verdict cannot be a clean GO")
p.add_argument("--disclosures", choices=["reviewed", "partial", "not-received"],
               default="not-received")
p.add_argument("--permits", choices=["clear", "open-items", "unchecked"],
               default="unchecked")
p.add_argument("--dealbreaker", action="append", default=[])
p.add_argument("--tradeoff", action="append", default=[])
p.add_argument("--stale", action="store_true")
a = p.parse_args()

nogo, cond, notes = [], [], []

# --- Hard no-go gates ---
for d in a.dealbreaker:
    nogo.append(f"dealbreaker: {d}")
if a.insurance == "declined":
    nogo.append("insurance: carriers declined — uninsurable is unownable")
if a.floor_margin < 0:
    nogo.append(f"reserve floor violated by ${-a.floor_margin:,.0f} at this price "
                "(lower the bid or walk; the floor is the family's own rule)")
if a.musthave_fails > 0 and a.musthave_policy == "auto-nogo":
    nogo.append(f"{a.musthave_fails} must-have fail(s), policy=auto-nogo")
gap = a.values_threshold - a.values_score
if gap > a.values_soft_band:
    nogo.append(f"values {a.values_score:.1f} is {gap:.1f} below the user's own "
                f"bar of {a.values_threshold:.1f}")

# --- Conditional gates ---
if 0 < gap <= a.values_soft_band:
    cond.append(f"values near-miss: {a.values_score:.1f} vs bar {a.values_threshold:.1f}")
if a.insurance == "unbound":
    cond.append("insurance quote not yet bound (dealbreaker-class until it is)")
if a.musthave_fails > 0 and a.musthave_policy == "conditional":
    cond.append(f"{a.musthave_fails} must-have fail(s) — user chose waivable policy; "
                "waive explicitly or walk")
if 0 <= a.floor_margin < a.min_floor_margin:
    cond.append(f"floor margin ${a.floor_margin:,.0f} is under the user's comfort "
                f"level ${a.min_floor_margin:,.0f}")
if a.unknowns >= a.unknowns_limit:
    cond.append(f"{a.unknowns} unknowns unresolved (limit {a.unknowns_limit}) — "
                "convert to action items before offering")
if a.clearing_center and a.ceiling and a.clearing_center > a.ceiling:
    cond.append(f"clearing center ${a.clearing_center:,.0f} > ceiling "
                f"${a.ceiling:,.0f}: bid the cap, expect to lose, call that success")
if a.stale:
    cond.append("financials STALE (>30 days) — refresh before signing anything")

# --- Evidence gates: documents before price ---
if not a.sqft_verified:
    cond.append("square footage not reconciled on an above-grade basis (rule "
                "zero) — the clearing band, the $/sqft and any auction flag are "
                "all unverified until it is")
if a.disclosures != "reviewed":
    cond.append(f"disclosure packet {a.disclosures.replace('-', ' ')} — read it "
                "before the number is final; never waive inspection blind")
if a.permits != "clear":
    cond.append(f"permits {a.permits.replace('-', ' ')} — confirm every final "
                "(building, zoning, project) and that code enforcement cases are "
                "closed")

# --- Confidence ---
evidence_complete = (a.sqft_verified and a.disclosures == "reviewed"
                     and a.permits == "clear")
if (a.unknowns <= 2 and a.insurance == "bound" and a.comps_n >= 5
        and not a.stale and evidence_complete):
    confidence = "High"
elif (a.unknowns >= a.unknowns_limit + 1 or a.comps_n < 4 or a.stale
      or not a.sqft_verified or a.disclosures == "not-received"):
    confidence = "Low"
else:
    confidence = "Medium"

verdict = "NO-GO" if nogo else ("CONDITIONAL GO" if cond else "GO")

print(f"VERDICT: {verdict}   confidence: {confidence}")
for g in nogo:
    print(f"  [NO-GO gate]        {g}")
for g in cond:
    print(f"  [conditional gate]  {g}")
if verdict == "GO":
    print("  all gates clear: values above the user's bar, must-haves met, floor "
          "margin comfortable, insurance bound, documents in hand")
if a.tradeoff:
    print("TRADEOFF LEDGER (accepted with eyes open):")
    for t in a.tradeoff:
        print(f"  - {t}")
print("Rule: the report's verdict must match this output, or be labeled "
      "OVERRIDE with a written reason. Decision support, not advice.")
