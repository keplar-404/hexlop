# Crop Rotation Reference

Rule-of-thumb agronomy, commonly cited across land-grant extension services (Iowa State,
Purdue, Univ. of Nebraska, and similar). These are general guidance, not a substitute for
a soil test or a local extension agent who knows the actual field history — nitrogen
credits especially vary by soil type, region, and stand condition, so treat the ranges
below as a starting point for the conversation, not a precise number to plug into a
fertilizer plan without verification.

## Crop families (avoid repeating a family back-to-back)

Repeating the same family in consecutive years builds up family-specific pests, weeds,
and diseases in the soil (e.g. corn rootworm, soybean cyst nematode).

| Family | Common crops |
|---|---|
| Grasses (Poaceae) | Corn, wheat, sorghum, oats, barley, rice |
| Legumes (Fabaceae) | Soybeans, field peas, dry beans, alfalfa, clover |
| Nightshades (Solanaceae) | Potatoes, tomatoes, peppers, eggplant |
| Brassicas | Canola, broccoli, cabbage, kale, mustard, turnips |
| Cucurbits | Squash, cucumber, melon, pumpkin |
| Umbellifers (Apiaceae) | Carrots, celery, parsley |
| Chenopods | Sugar beets, spinach, quinoa |

## Nitrogen credit from a prior legume year

A real, quantifiable input-cost offset — not just a "soil health" platitude. How many
fewer pounds of N/acre a following non-legume crop typically needs, based on what grew
the year before:

| Prior crop | Commonly-cited N credit range (lbs N/acre) |
|---|---|
| Soybeans → corn | 0–20 (modern guidance trends toward the low end of this; older rules of thumb cited up to 40 — check current local extension recommendations) |
| Alfalfa stand (good, ≥2 yrs) → corn | 80–150, depending on stand density and age |
| Field peas / dry beans → following crop | 20–40 |
| Clover cover crop → following crop | 40–80, depending on growth and termination timing |

**Use this to offset the fertilizer line item in the breakeven calculator** — if last
year's field was soybeans, the corn budget's fertilizer cost this year is genuinely lower
than a corn-after-corn budget, and this is why.

## Simple rule this tool checks

1. Flags if the proposed crop is the same family as last year (pest/disease carryover risk).
2. If the prior crop was a legume, surfaces the nitrogen credit range as a reminder to
   adjust the fertilizer cost input in `breakeven.py` accordingly.
