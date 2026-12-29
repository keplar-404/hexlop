#!/usr/bin/env python3
"""Per-acre crop breakeven and profitability calculator.

Standard agricultural economics formulas — no external data needed, pure
math from user-supplied costs and a price/yield. Shows every intermediate
number so the result can be verified by hand, not just trusted blind.

Usage:
    python3 breakeven.py --seed 65 --fertilizer 140 --chemical 55 \
        --fuel-labor 45 --land-rent 220 --expected-yield 195 --price 4.35
"""
import argparse
import sys


def main():
    p = argparse.ArgumentParser(description="Per-acre crop breakeven and profitability calculator")
    p.add_argument("--seed", type=float, default=None, help="$ / acre")
    p.add_argument("--fertilizer", type=float, default=None, help="$ / acre")
    p.add_argument("--chemical", type=float, default=None, help="$ / acre (herbicide/pesticide)")
    p.add_argument("--fuel-labor", type=float, default=None, help="$ / acre")
    p.add_argument("--land-rent", type=float, default=None, help="$ / acre (cash rent or land cost equivalent)")
    p.add_argument("--other", type=float, default=None, help="$ / acre, anything not covered above")
    p.add_argument("--acres", type=float, default=1.0, help="total acres, for a farm-wide total (default 1 = per-acre only)")
    p.add_argument("--expected-yield", type=float, required=True, help="expected yield per acre (bu, cwt, etc.)")
    p.add_argument("--price", type=float, required=True, help="expected price per unit of yield")
    args = p.parse_args()

    cost_fields = {
        "Seed": args.seed,
        "Fertilizer": args.fertilizer,
        "Chemical": args.chemical,
        "Fuel/Labor": args.fuel_labor,
        "Land rent": args.land_rent,
        "Other": args.other,
    }
    provided = {k: v for k, v in cost_fields.items() if v is not None}
    missing = [k for k, v in cost_fields.items() if v is None]

    if not provided:
        print("No costs provided at all — nothing to calculate. Provide at least one cost flag.", file=sys.stderr)
        sys.exit(1)

    total_cost_per_acre = sum(provided.values())

    print("=== Cost breakdown (per acre) ===")
    for k, v in provided.items():
        print(f"  {k:<12} ${v:>8.2f}")
    print(f"  {'TOTAL':<12} ${total_cost_per_acre:>8.2f}")

    if missing:
        print(
            f"\n⚠ Not counted (no flag given): {', '.join(missing)}. "
            "If any of these actually apply to this crop, the breakeven numbers below "
            "understate true cost — this tool does not assume $0 silently, it just "
            "excludes what you didn't provide.",
            file=sys.stderr,
        )

    breakeven_yield = total_cost_per_acre / args.price
    breakeven_price = total_cost_per_acre / args.expected_yield
    revenue_per_acre = args.expected_yield * args.price
    profit_per_acre = revenue_per_acre - total_cost_per_acre
    roi_pct = (profit_per_acre / total_cost_per_acre) * 100 if total_cost_per_acre else float("nan")

    print("\n=== Breakeven ===")
    print(f"  Breakeven yield (at ${args.price:.2f}/unit): {breakeven_yield:.1f} units/acre")
    print(f"  Breakeven price (at {args.expected_yield:.1f} units/acre): ${breakeven_price:.2f}/unit")

    print("\n=== At your expected yield and price ===")
    print(f"  Revenue/acre:  ${revenue_per_acre:>9.2f}")
    print(f"  Cost/acre:     ${total_cost_per_acre:>9.2f}")
    print(f"  Profit/acre:   ${profit_per_acre:>9.2f}")
    print(f"  ROI:           {roi_pct:>9.1f}%")

    if args.acres != 1.0:
        print(f"\n=== Farm total ({args.acres:.0f} acres) ===")
        print(f"  Total revenue: ${revenue_per_acre * args.acres:>12,.2f}")
        print(f"  Total cost:    ${total_cost_per_acre * args.acres:>12,.2f}")
        print(f"  Total profit:  ${profit_per_acre * args.acres:>12,.2f}")

    if profit_per_acre < 0:
        print(
            f"\n⚠ At these numbers, this crop loses ${-profit_per_acre:.2f}/acre. "
            "Yield needs to reach "
            f"{breakeven_yield:.1f} units/acre at this price, or price needs to reach "
            f"${breakeven_price:.2f}/unit at this yield, just to break even."
        )


if __name__ == "__main__":
    main()
