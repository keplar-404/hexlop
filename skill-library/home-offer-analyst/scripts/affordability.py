#!/usr/bin/env python3
"""Cash to close and post-close liquidity vs. the family reserve floor.

  python3 affordability.py --price 1900000 --down 830000 \
      --deployable 1509288 --floor 400000 \
      --transfer-tax-pct 1.5 --transfer-split 0.5 --other-closing 23500

Transfer tax is jurisdiction-specific (tiers, who pays); pass what applies.
Deployable = liquid classes only (see financials template). Locked, retirement,
education, and business assets never enter this script.
"""
import argparse

p = argparse.ArgumentParser()
p.add_argument("--price", type=float, required=True)
p.add_argument("--down", type=float, required=True)
p.add_argument("--deployable", type=float, required=True)
p.add_argument("--floor", type=float, required=True)
p.add_argument("--transfer-tax-pct", type=float, default=0.0)
p.add_argument("--transfer-split", type=float, default=0.5, help="buyer share 0-1")
p.add_argument("--other-closing", type=float, default=0.0,
               help="lender/title/escrow/prepaids net of credits")
p.add_argument("--emd-pct", type=float, default=3.0)
p.add_argument("--gains-tax-reserve", type=float, default=0.0,
               help="estimated tax on liquidation gains; advisor supplies")
a = p.parse_args()

tt = a.price * a.transfer_tax_pct / 100 * a.transfer_split
ctc = a.down + tt + a.other_closing
left = a.deployable - ctc - a.gains_tax_reserve
margin = left - a.floor
emd = a.price * a.emd_pct / 100

print(f"cash to close  ${ctc:,.0f}  (down ${a.down:,.0f} + transfer ${tt:,.0f} + other ${a.other_closing:,.0f})")
print(f"EMD            ${emd:,.0f}  ({a.emd_pct}%) — stage in cash BEFORE acceptance if the wire window is short")
print(f"post-close     ${left:,.0f} liquid"
      + (f" (after ${a.gains_tax_reserve:,.0f} gains-tax reserve)" if a.gains_tax_reserve else " (BEFORE gains taxes — get advisor estimate)"))
print(f"reserve floor  ${a.floor:,.0f} -> margin {'+' if margin >= 0 else ''}${margin:,.0f}"
      + ("  *** BELOW FLOOR — this price violates the family's written limit ***" if margin < 0 else ""))
