---
name: farm-economics
tags: farming
when_to_use: Works out crop budgets (US data). For example: "Will this crop earn money?." Crop budget, breakeven, and profitability analysis for row-crop and specialty farm operations. Pulls real historical/current commodity prices and yields from the USDA NASS QuickStats API, calculates per-acre breakeven yield/price, profit margin, and ROI from user-supplied input costs, and gives rule-based crop rotation guidance grounded in…
license: MIT, see LICENSE. By Mike Blythe, from github.com/mikeblythe/farm-economics (3a70a2a). Changed for Hexlop.
---

# On Hexlop's computer (this part wins over the text below)

- Copy this skill to the computer first: `get_skill` with `to_computer: true`. It is then in `~/.skills/farm-economics`.

# Farm Economics

Real farm-decision math, not vibes. Three tools, each independent:

## 1. Commodity price/yield lookup (`scripts/nass_lookup.py`)

Queries the real USDA NASS QuickStats API for historical and current commodity prices
and yields by state, county, and year. **Requires a free API key** — the user gets one
at https://quickstats.nass.usda.gov/api (instant, email-delivered, no cost). Set it as
`NASS_API_KEY` in the environment before running.

```bash
python3 scripts/nass_lookup.py --commodity CORN --state IA --year 2025 --data-item "PRICE RECEIVED"
python3 scripts/nass_lookup.py --commodity SOYBEANS --state IL --year 2025 --data-item YIELD
```

Without a key, the script explains how to get one and exits cleanly — it never fabricates
a price or yield number. Real farm decisions run on real data or none at all.

## 2. Breakeven & profitability calculator (`scripts/breakeven.py`)

Takes per-acre input costs and either a known price/yield or a NASS lookup result, and
computes:
- Breakeven yield (at a given price) and breakeven price (at a given yield)
- Profit/loss per acre and total, at the expected yield and price
- Return on investment

```bash
python3 scripts/breakeven.py \
  --seed 65 --fertilizer 140 --chemical 55 --fuel-labor 45 --land-rent 220 \
  --expected-yield 195 --price 4.35
```

All cost categories are optional flags — omit what doesn't apply, add `--other` for
anything uncategorized. Never guesses a missing cost; if the total looks incomplete
(e.g. land rent is missing entirely) it says so rather than silently treating it as zero.

## 3. Crop rotation advisor (`reference/rotation-guide.md` + `scripts/rotation_check.py`)

Rule-based, not AI-guessed: checks a proposed rotation against real, commonly-cited
land-grant extension agronomy — crop family grouping (don't repeat a family back-to-back;
disease/pest carryover), and nitrogen credit from a prior legume year (a real, quantified
input-cost offset, not a vague "soil health" claim).

```bash
python3 scripts/rotation_check.py --history "CORN,SOYBEANS,CORN" --proposed SOYBEANS
```

## Honesty rules for this skill

- Never fabricate a commodity price or yield — pull it from NASS or ask the user for it.
- Never present a rotation suggestion as agronomic certainty — it's a rule-of-thumb
  cross-check against commonly-cited extension guidance, not a substitute for a local
  agronomist who knows the actual field history and soil test results.
- Always show the math, not just the conclusion — a farmer should be able to verify
  every number by hand.
