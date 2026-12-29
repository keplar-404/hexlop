#!/usr/bin/env python3
"""Financing solver, three modes.

  python3 mortgage.py target-payment --payment 6500 --rate 6.125 --price 1900000
  python3 mortgage.py fixed-down     --price 1900000 --down-pct 20 --rate 6.5
  python3 mortgage.py max-price      --payment 6500 --rate 6.125 --down-cash 830000

Taxes/insurance are OUTSIDE the payment unless --tax-rate/--ins-annual given,
in which case an all-in line prints too. Rates are user-supplied with a date;
this script never assumes a rate.
"""
import argparse


def pi(loan, rate_pct, n=360):
    r = rate_pct / 100 / 12
    return loan * (r * (1 + r) ** n) / ((1 + r) ** n - 1)


def loan_for(payment, rate_pct, n=360):
    r = rate_pct / 100 / 12
    return payment * ((1 + r) ** n - 1) / (r * (1 + r) ** n)


def addons(price, args):
    tax_mo = price * (args.tax_rate / 100) / 12 if args.tax_rate else 0
    tax_mo += (args.parcel_annual or 0) / 12
    ins_mo = (args.ins_annual or 0) / 12
    return tax_mo, ins_mo


def main():
    p = argparse.ArgumentParser()
    p.add_argument("mode", choices=["target-payment", "fixed-down", "max-price"])
    p.add_argument("--payment", type=float)
    p.add_argument("--rate", type=float, required=True, help="annual %, quote-dated by the caller")
    p.add_argument("--price", type=float)
    p.add_argument("--down-pct", type=float)
    p.add_argument("--down-cash", type=float)
    p.add_argument("--tax-rate", type=float, help="annual ad valorem %")
    p.add_argument("--parcel-annual", type=float, help="flat parcel/special charges $/yr")
    p.add_argument("--ins-annual", type=float, help="UNVERIFIED unless a binding quote exists")
    a = p.parse_args()

    if a.mode == "target-payment":
        loan = loan_for(a.payment, a.rate)
        down = (a.price - loan) if a.price else None
        print(f"loan ${loan:,.0f} at {a.rate}% -> P&I ${pi(loan, a.rate):,.0f}/mo")
        if down is not None:
            print(f"price ${a.price:,.0f} -> down ${down:,.0f} ({down/a.price:.1%})")
            t, i = addons(a.price, a)
            if t or i:
                print(f"all-in ~${a.payment + t + i:,.0f}/mo (tax ${t:,.0f} + ins ${i:,.0f}"
                      f"{' UNVERIFIED' if a.ins_annual else ''})")
    elif a.mode == "fixed-down":
        down = a.price * a.down_pct / 100
        loan = a.price - down
        pmt = pi(loan, a.rate)
        print(f"price ${a.price:,.0f}  down ${down:,.0f} ({a.down_pct}%)  loan ${loan:,.0f}")
        print(f"P&I ${pmt:,.0f}/mo at {a.rate}%")
        t, i = addons(a.price, a)
        if t or i:
            print(f"all-in ~${pmt + t + i:,.0f}/mo")
    else:  # max-price
        loan = loan_for(a.payment, a.rate)
        price = loan + (a.down_cash or 0)
        print(f"P&I ${a.payment:,.0f}/mo at {a.rate}% supports loan ${loan:,.0f}")
        print(f"+ down cash ${a.down_cash or 0:,.0f} -> max price ${price:,.0f}")
    print("Rate must carry a quote date. Confirm with the lender before offering.")


if __name__ == "__main__":
    main()
