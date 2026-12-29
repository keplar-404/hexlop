#!/usr/bin/env python3
"""Query the real USDA NASS QuickStats API for commodity price/yield data.

Verified against the actual documented API (quickstats.nass.usda.gov/api) —
parameter names and query format confirmed against the official docs, not
guessed. Never fabricates a number: if the API key is missing or the query
returns nothing, it says so and exits, rather than inventing a plausible price.

Usage:
    export NASS_API_KEY=your-key-here   # free, from https://quickstats.nass.usda.gov/api
    python3 nass_lookup.py --commodity CORN --state IA --year 2025 --data-item "PRICE RECEIVED"
    python3 nass_lookup.py --commodity SOYBEANS --state IL --year 2025 --data-item YIELD
"""
import argparse
import json
import os
import sys
import urllib.parse
import urllib.request

API_BASE = "https://quickstats.nass.usda.gov/api/api_GET/"
KEY_SIGNUP_URL = "https://quickstats.nass.usda.gov/api"


def main():
    parser = argparse.ArgumentParser(description="Look up real USDA NASS commodity data")
    parser.add_argument("--commodity", required=True, help="e.g. CORN, SOYBEANS, WHEAT")
    parser.add_argument("--state", required=True, help="2-letter state code, e.g. IA")
    parser.add_argument("--year", required=True, type=int)
    parser.add_argument(
        "--data-item",
        required=True,
        choices=["PRICE RECEIVED", "YIELD"],
        help="Which statistic to pull",
    )
    parser.add_argument("--format", default="JSON", choices=["JSON", "CSV", "XML"])
    args = parser.parse_args()

    api_key = os.environ.get("NASS_API_KEY")
    if not api_key:
        print(
            "No NASS_API_KEY set. This tool will not fabricate a price or yield number.\n"
            f"Get a free key (instant, email-delivered) at: {KEY_SIGNUP_URL}\n"
            "Then: export NASS_API_KEY=your-key-here",
            file=sys.stderr,
        )
        sys.exit(1)

    params = {
        "key": api_key,
        "commodity_desc": args.commodity.upper(),
        "state_alpha": args.state.upper(),
        "year": args.year,
        "statisticcat_desc": args.data_item.upper(),
        "source_desc": "SURVEY",
        "format": args.format,
    }
    url = f"{API_BASE}?{urllib.parse.urlencode(params)}"

    try:
        with urllib.request.urlopen(url, timeout=15) as resp:
            body = resp.read().decode("utf-8")
    except Exception as e:
        print(f"NASS API request failed: {e}", file=sys.stderr)
        sys.exit(1)

    if args.format == "JSON":
        data = json.loads(body)
        records = data.get("data", [])
        if not records:
            print(
                f"No NASS records found for {args.commodity} / {args.state} / {args.year} "
                f"/ {args.data_item}. Try a different year or check the commodity name "
                "against USDA's exact terminology (case-sensitive, all-caps).",
                file=sys.stderr,
            )
            sys.exit(1)
        for r in records:
            print(
                f"{r.get('short_desc', args.data_item)}: {r.get('Value')} "
                f"{r.get('unit_desc', '')} "
                f"({r.get('state_alpha')}, {r.get('year')}, source: {r.get('source_desc')})"
            )
    else:
        print(body)


if __name__ == "__main__":
    main()
