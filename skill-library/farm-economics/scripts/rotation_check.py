#!/usr/bin/env python3
"""Rule-based crop rotation cross-check against commonly-cited extension agronomy.

Not agronomic certainty — a sanity check against the same general guidance a land-grant
extension office would give, using the family groupings and nitrogen-credit ranges in
reference/rotation-guide.md. See that file for sourcing notes and caveats.

Usage:
    python3 rotation_check.py --history "CORN,SOYBEANS,CORN" --proposed SOYBEANS
"""
import argparse
import sys

FAMILIES = {
    "CORN": "Grasses", "WHEAT": "Grasses", "SORGHUM": "Grasses", "OATS": "Grasses",
    "BARLEY": "Grasses", "RICE": "Grasses",
    "SOYBEANS": "Legumes", "FIELD PEAS": "Legumes", "DRY BEANS": "Legumes",
    "ALFALFA": "Legumes", "CLOVER": "Legumes",
    "POTATOES": "Nightshades", "TOMATOES": "Nightshades", "PEPPERS": "Nightshades",
    "EGGPLANT": "Nightshades",
    "CANOLA": "Brassicas", "BROCCOLI": "Brassicas", "CABBAGE": "Brassicas",
    "KALE": "Brassicas", "MUSTARD": "Brassicas", "TURNIPS": "Brassicas",
    "SQUASH": "Cucurbits", "CUCUMBER": "Cucurbits", "MELON": "Cucurbits",
    "PUMPKIN": "Cucurbits",
    "CARROTS": "Umbellifers", "CELERY": "Umbellifers", "PARSLEY": "Umbellifers",
    "SUGAR BEETS": "Chenopods", "SPINACH": "Chenopods", "QUINOA": "Chenopods",
}

LEGUMES = {"SOYBEANS", "FIELD PEAS", "DRY BEANS", "ALFALFA", "CLOVER"}

N_CREDIT_RANGES = {
    "SOYBEANS": "0-20 lbs N/acre (modern guidance trends low end; verify with local extension)",
    "ALFALFA": "80-150 lbs N/acre depending on stand density/age",
    "FIELD PEAS": "20-40 lbs N/acre",
    "DRY BEANS": "20-40 lbs N/acre",
    "CLOVER": "40-80 lbs N/acre depending on growth/termination timing",
}


def main():
    p = argparse.ArgumentParser(description="Rule-based crop rotation cross-check")
    p.add_argument("--history", required=True, help="Comma-separated prior crops, oldest first, e.g. 'CORN,SOYBEANS,CORN'")
    p.add_argument("--proposed", required=True, help="Crop being considered for the next season")
    args = p.parse_args()

    history = [c.strip().upper() for c in args.history.split(",") if c.strip()]
    proposed = args.proposed.strip().upper()

    unknown = [c for c in history + [proposed] if c not in FAMILIES]
    if unknown:
        print(
            f"Not in the reference list: {', '.join(unknown)}. "
            "This tool only knows the crops in reference/rotation-guide.md — "
            "add more if needed rather than guessing at an unlisted crop's family.",
            file=sys.stderr,
        )

    if proposed not in FAMILIES:
        sys.exit(1)

    last_crop = history[-1] if history else None
    proposed_family = FAMILIES[proposed]

    print(f"Proposed: {proposed} ({proposed_family})")
    print(f"History (oldest→newest): {' -> '.join(history) if history else '(none given)'}")
    print()

    if last_crop and last_crop in FAMILIES:
        last_family = FAMILIES[last_crop]
        if last_family == proposed_family:
            print(
                f"⚠ FAMILY REPEAT: last year was {last_crop} ({last_family}), same family as "
                f"the proposed {proposed}. Real risk here — carryover pests/diseases specific "
                f"to this family (e.g. corn rootworm building up under repeated corn, soybean "
                f"cyst nematode under repeated soybeans). Not automatically wrong, but worth a "
                f"deliberate reason if you're doing it (e.g. corn-on-corn for a specific market)."
            )
        else:
            print(f"✓ Family change from last year ({last_family} → {proposed_family}) — no repeat-family flag.")

        if last_crop in LEGUMES and proposed_family != "Legumes":
            print(
                f"\n💰 Nitrogen credit available: last year was {last_crop}, a legume. "
                f"Commonly-cited credit range: {N_CREDIT_RANGES[last_crop]}. "
                "Worth reflecting this in the --fertilizer figure you feed into breakeven.py — "
                "a corn-after-soybeans budget genuinely costs less in fertilizer than "
                "corn-after-corn."
            )
    else:
        print("No prior-crop history given — can't check for family repeat or nitrogen credit.")


if __name__ == "__main__":
    main()
