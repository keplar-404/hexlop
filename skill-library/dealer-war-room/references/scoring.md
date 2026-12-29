# Scoring

All numbers come from the seats' cards. The Chair computes, never invents. Use the last round that ran.

## Council score (the seven advisors)

Each advisor scores every option 0 to 10. For each option:

`council score = sum(weight x advisor score) / sum(weight)`, one decimal. Show the math per option, e.g. `D (3x7 + 3x8 + 2x7) / 8 = 7.4`.

The recommended option is the one with the highest council score, unless an override removes it.

## Customer experience score (separate)

The Customer scores every option 0 to 10 on customer experience only: convenience, clarity, trust, time, reliability, accessibility, transparency. It never scores dealership profit. Its card also gives a breakdown on those seven dimensions. Report the CX scores next to the council scores, never averaged into them.

## Verdict bands (on the recommended option's council score)

| Score | Verdict |
|---|---|
| 7.5 to 10 | GO |
| 6.0 to 7.4 | GO WITH CONDITIONS |
| 4.5 to 5.9 | RESHAPE |
| below 4.5 | DON'T DO IT |

WAIT replaces the band when the option depends on an unmet prerequisite (name the trigger and date). DON'T DO IT also applies when keeping the status quo is itself the top option and the change is the question.

## Overrides and risk flags (stated in the report, never averaged away)

1. **Ruin cap.** Any advisor at `RUIN RISK: likely` on the recommended option caps the verdict at RESHAPE until the resolution names a mitigation that seat endorsed.
2. **Customer-experience flag.** A CX score under 5 on the recommended option is a visible risk flag. It caps the verdict at RESHAPE unless a condition fixes the Customer's objection.
3. **One-way door cap.** A one-way door with a spread of 4 or more caps at GO WITH CONDITIONS, with the cheapest test as a precondition.
4. **Unanimity check.** If every advisor's top option is the same within 1 point in Round 1, the Chair makes the strongest unargued alternative a crux and names who must argue it.

## Avoid false precision

Scores are judgments, not measurements. Report one decimal for averages, whole numbers per seat, and the spread. Financial figures in the verdict carry their provenance (user, sample, calculation, connected, estimate) and keep funnel steps separate.

## Spread, confidence, support

- `spread` = highest minus lowest advisor score on the recommended option.
- `confidence` = average advisor confidence x 2, minus 1 if the spread is 5 or more (1 to 10).
- `support` = weighted average of Round 3 FINAL SCORE (support for the resolution as written).
