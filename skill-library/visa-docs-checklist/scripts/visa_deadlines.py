#!/usr/bin/env python3
"""Compute US immigration windows and deadlines from a JSON profile of known dates.

General information only, not legal advice. Every date is an estimate from a general
rule (see references/deadline-rules.md); confirm with an attorney or DSO.

Usage:
  visa_deadlines.py PROFILE.json [--json] [--ics OUT.ics] [--today YYYY-MM-DD]
  visa_deadlines.py --fields        list every supported profile field

Exit codes: 0 ok, 1 something is overdue or due within 30 days, 2 bad input.
"""
import argparse
import calendar
import datetime as dt
import json
import sys
import uuid

FIELDS = {
    # general
    "status": "current status, e.g. H-1B, O-1, L-1, TN, E-3, F-1, H-4, LPR (text)",
    "today": "override today's date (date)",
    "passport_expiry": "passport expiry (date)",
    "i94_expiry": "end date on the most recent I-94 (date)",
    "status_expiry": "end date of the current approved petition or status (date)",
    # H-1B and other work visas
    "employment_end": "last day of employment after a layoff or resignation (date)",
    "extension_filed": "date a same-employer extension was filed (date)",
    "h1b_first_start": "first day in H-1B or L status (date)",
    "days_outside_us": "days spent outside the US while in H/L status, for recapture (number)",
    # F-1
    "program_end": "program end date on the I-20 (date)",
    "opt_ead_end": "end date on the post-completion OPT EAD (date)",
    "stem_filed": "date the STEM OPT I-765 was filed (date)",
    "opt_start": "start date on the OPT EAD (date)",
    "unemployment_days_used": "OPT unemployment days used so far (number)",
    "on_stem_opt": "true if currently on STEM OPT (boolean)",
    "currently_unemployed": "true if not employed right now (boolean)",
    "h1b_requested_start": "requested start date on a cap H-1B petition, for cap-gap (date)",
    # green card
    "perm_certified": "date PERM labor certification was approved (date)",
    "i485_filed": "date the I-485 was filed (date)",
    "ead_expiry": "expiry of a current EAD card (date)",
    "green_card_expiry": "expiry on a 10-year green card (date)",
    "conditional_gc_expiry": "expiry on a 2-year conditional green card (date)",
    "lpr_since": "'resident since' date on the green card (date)",
    "married_to_usc": "true if married to and living with a US citizen for the 3-year route (boolean)",
}
DATE_FIELDS = {k for k, v in FIELDS.items() if v.endswith("(date)")}
WORK_VISA_GRACE = {"H-1B", "H-1B1", "O-1", "O-1A", "O-1B", "L-1", "L-1A", "L-1B", "TN", "E-1", "E-2", "E-3"}
DISCLAIMER = "Estimates from general rules, not legal advice. Confirm every date with your attorney, employer's counsel or DSO."


def add_days(d, n):
    return d + dt.timedelta(days=n)


def add_months(d, n):
    m = d.month - 1 + n
    y, m = d.year + m // 12, m % 12 + 1
    return d.replace(year=y, month=m, day=min(d.day, calendar.monthrange(y, m)[1]))


def add_years(d, n):
    return add_months(d, 12 * n)


def parse(profile):
    errors, p = [], {}
    for k, v in profile.items():
        if k not in FIELDS:
            errors.append(f"unknown field '{k}' (run --fields)")
            continue
        if k in DATE_FIELDS:
            try:
                p[k] = dt.date.fromisoformat(str(v))
            except ValueError:
                errors.append(f"{k}: '{v}' is not a YYYY-MM-DD date")
        elif k in ("days_outside_us", "unemployment_days_used"):
            if not isinstance(v, int) or v < 0:
                errors.append(f"{k}: must be a whole number of days")
            else:
                p[k] = v
        elif k in ("on_stem_opt", "currently_unemployed", "married_to_usc"):
            if not isinstance(v, bool):
                errors.append(f"{k}: must be true or false")
            else:
                p[k] = v
        else:
            p[k] = str(v).strip().upper()
    return p, errors


def compute(p, today):
    ev, notes = [], []

    def add(date, kind, what, rule, action=""):
        ev.append({"date": date, "kind": kind, "event": what, "rule": rule, "action": action})

    status = p.get("status", "")

    if "passport_expiry" in p:
        add(add_months(p["passport_expiry"], -6), "opens", "Passport has under 6 months left", "R-PASSPORT",
            "Renew the passport; visas, I-94 end dates and petitions can be cut short to its expiry")
        add(p["passport_expiry"], "deadline", "Passport expires", "R-PASSPORT")

    if "i94_expiry" in p:
        add(p["i94_expiry"], "deadline", "I-94 authorized stay ends", "R-I94",
            "Have a timely filed extension or change of status, or depart, by this date")

    if "employment_end" in p:
        if status and status not in WORK_VISA_GRACE:
            notes.append(f"The 60-day grace period applies to H-1B, O-1, L-1, TN and E statuses, not to '{status}'.")
        else:
            end = add_days(p["employment_end"], 60)
            capped = "i94_expiry" in p and p["i94_expiry"] < end
            if capped:
                end = p["i94_expiry"]
            add(end, "deadline", "Grace period after job loss ends" + (" (capped by I-94 date)" if capped else ""),
                "R-GRACE", "By this date: new employer files a transfer, file a change of status, or depart")

    if "status_expiry" in p and status in ("H-1B", "L-1", "L-1A", "L-1B", "O-1", "O-1A", "O-1B", "E-3", "TN") \
            and "extension_filed" not in p:
        add(add_months(p["status_expiry"], -6), "opens", "Extension can be filed (up to 6 months early)", "R-EXT-EARLY",
            "Ask the employer to start the extension")
        add(p["status_expiry"], "deadline", "Current approval ends: extension must be filed before this", "R-240")

    if "extension_filed" in p:
        if "status_expiry" not in p:
            notes.append("extension_filed needs status_expiry to compute the 240-day rule.")
        elif p["extension_filed"] > p["status_expiry"]:
            notes.append("The extension was filed after the status end date, so the 240-day rule may not apply. Talk to an attorney.")
        else:
            add(add_days(p["status_expiry"], 240), "deadline", "240-day work authorization while extension is pending ends",
                "R-240", "If still pending near this date, ask counsel about premium processing or other options")

    if "h1b_first_start" in p:
        max_out = add_days(add_years(p["h1b_first_start"], 6), p.get("days_outside_us", 0))
        add(add_days(max_out, -365), "deadline", "Latest date to file PERM or I-140 for 1-year extensions past 6 years",
            "R-AC21-106", "If a green card is planned, PERM or I-140 should be filed before this")
        add(max_out, "deadline", "H-1B/L 6-year limit reached (incl. recaptured days)", "R-6YR",
            "Needs an AC21 extension (pending PERM/I-140 or approved I-140) or a change of status")

    if "program_end" in p:
        add(add_days(p["program_end"], -90), "opens", "Post-completion OPT filing window opens", "R-OPT",
            "Ask the DSO for the OPT recommendation (file within 30 days of it)")
        add(p["program_end"], "info", "Program end date on I-20", "R-OPT")
        add(add_days(p["program_end"], 60), "deadline", "Post-completion OPT filing window closes", "R-OPT")

    if "opt_ead_end" in p and not p.get("on_stem_opt"):
        add(add_days(p["opt_ead_end"], -90), "opens", "STEM OPT filing window opens", "R-STEM",
            "Get the I-983 signed and the DSO's STEM recommendation (file within 60 days of it)")
        add(p["opt_ead_end"], "deadline", "OPT EAD expires: STEM OPT must be filed before this", "R-STEM")
        if "stem_filed" in p:
            if p["stem_filed"] <= p["opt_ead_end"]:
                add(add_days(p["opt_ead_end"], 180), "deadline", "180-day work extension while STEM OPT is pending ends", "R-STEM")
            else:
                notes.append("STEM OPT was filed after the OPT EAD expired; the 180-day extension may not apply. Ask the DSO.")

    if "unemployment_days_used" in p:
        limit = 150 if p.get("on_stem_opt") else 90
        left = limit - p["unemployment_days_used"]
        if left <= 0:
            notes.append(f"Unemployment days used ({p['unemployment_days_used']}) meet or exceed the {limit}-day limit. Contact the DSO now.")
        elif p.get("currently_unemployed"):
            add(add_days(today, left), "deadline", f"OPT unemployment limit reached if still unemployed ({left} of {limit} days left)",
                "R-UNEMP", "Start qualifying employment before this date")
        else:
            notes.append(f"OPT unemployment: {left} of {limit} days left.")

    if "h1b_requested_start" in p:
        y = p["h1b_requested_start"].year + (1 if p["h1b_requested_start"].month >= 10 else 0)
        add(dt.date(y, 4, 1), "deadline", "Cap-gap extension ends (if the H-1B is still pending)", "R-CAPGAP",
            "Ask the DSO for a cap-gap I-20 once the H-1B receipt arrives")

    if "perm_certified" in p:
        add(add_days(p["perm_certified"], 180), "deadline", "PERM certification expires: I-140 must be filed by this", "R-PERM")

    if "i485_filed" in p:
        add(add_days(p["i485_filed"], 180), "opens", "I-485 pending 180 days: AC21 job portability possible", "R-AC21-204J",
            "A same-or-similar job change needs Supplement J; talk to counsel first")

    if "ead_expiry" in p:
        add(add_days(p["ead_expiry"], -180), "opens", "EAD renewal can be filed (up to 180 days early)", "R-EAD")
        add(p["ead_expiry"], "deadline", "EAD expires", "R-EAD")

    if "green_card_expiry" in p:
        add(add_months(p["green_card_expiry"], -6), "opens", "I-90 green card renewal can be filed", "R-I90")
        add(p["green_card_expiry"], "info", "10-year green card expires (status itself does not)", "R-I90")

    if "conditional_gc_expiry" in p:
        add(add_days(p["conditional_gc_expiry"], -90), "opens", "I-751 filing window opens", "R-I751")
        add(p["conditional_gc_expiry"], "deadline", "Conditional green card expires: I-751 must be filed before this", "R-I751")

    if "lpr_since" in p:
        years = 3 if p.get("married_to_usc") else 5
        elig = add_years(p["lpr_since"], years)
        add(add_days(elig, -90), "opens", f"N-400 can be filed ({years}-year route, 90 days early)", "R-N400",
            "Count trips abroad first: long absences can break continuous residence")
        add(elig, "info", f"{years} years as a permanent resident", "R-N400")

    for e in ev:
        e["days_left"] = (e["date"] - today).days
        d = e["days_left"]
        if e["kind"] == "deadline":
            e["flag"] = "PAST" if d < 0 else "URGENT" if d <= 30 else "SOON" if d <= 90 else ""
        elif e["kind"] == "opens":
            e["flag"] = "OPEN" if d <= 0 else "SOON" if d <= 30 else ""
        else:
            e["flag"] = "REACHED" if d < 0 else ""  # a milestone in the past is not a missed deadline
    ev.sort(key=lambda e: (e["date"], e["event"]))
    return ev, notes


def render_md(ev, notes, today):
    out = [f"_{DISCLAIMER}_", "", f"Timeline as of {today.isoformat()}:", "",
           "| Date | Days | Flag | Event | Rule | What to do |", "|---|---:|---|---|---|---|"]
    for e in ev:
        flag = f"**{e['flag']}**" if e["flag"] in ("PAST", "URGENT") else e["flag"]
        out.append(f"| {e['date'].isoformat()} | {e['days_left']} | {flag} | {e['event']} | {e['rule']} | {e['action']} |")
    if not ev:
        out.append("| | | | No dates to compute: add fields (run --fields) | | |")
    if notes:
        out += ["", "Notes:"] + [f"- {n}" for n in notes]
    return "\n".join(out)


def render_ics(ev):
    stamp = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//visa-docs-checklist//EN", "CALSCALE:GREGORIAN"]
    for e in ev:
        if e["kind"] == "info":
            continue
        start = e["date"].strftime("%Y%m%d")
        end = add_days(e["date"], 1).strftime("%Y%m%d")
        summary = ("Deadline: " if e["kind"] == "deadline" else "Window opens: ") + e["event"]
        desc = (e["action"] + " | " if e["action"] else "") + f"Rule {e['rule']}. " + DISCLAIMER
        lines += ["BEGIN:VEVENT", f"UID:{uuid.uuid4()}@visa-docs-checklist", f"DTSTAMP:{stamp}",
                  f"DTSTART;VALUE=DATE:{start}", f"DTEND;VALUE=DATE:{end}",
                  "SUMMARY:" + ics_escape(summary), "DESCRIPTION:" + ics_escape(desc)]
        if e["kind"] == "deadline":
            lines += ["BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-P30D", "DESCRIPTION:" + ics_escape(summary), "END:VALARM"]
        lines.append("END:VEVENT")
    lines.append("END:VCALENDAR")
    return "\r\n".join(lines) + "\r\n"


def ics_escape(s):
    return s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def main(argv=None):
    ap = argparse.ArgumentParser(description="US immigration deadline calculator (not legal advice).")
    ap.add_argument("profile", nargs="?", help="JSON file with known dates")
    ap.add_argument("--json", action="store_true", help="print JSON instead of a markdown table")
    ap.add_argument("--ics", metavar="OUT", help="also write an .ics calendar file")
    ap.add_argument("--today", help="override today's date (YYYY-MM-DD)")
    ap.add_argument("--fields", action="store_true", help="list supported profile fields")
    a = ap.parse_args(argv)
    if a.fields:
        for k, v in FIELDS.items():
            print(f"{k:<24} {v}")
        return 0
    if not a.profile:
        ap.error("give a profile JSON file (or --fields)")
    try:
        with open(a.profile, encoding="utf-8") as f:
            raw = json.load(f)
        if not isinstance(raw, dict):
            raise ValueError("profile must be a JSON object")
    except (OSError, ValueError) as e:
        print(f"error: cannot read profile: {e}", file=sys.stderr)
        return 2
    p, errors = parse(raw)
    if a.today:
        try:
            p["today"] = dt.date.fromisoformat(a.today)
        except ValueError:
            errors.append("--today must be YYYY-MM-DD")
    if errors:
        for e in errors:
            print("error: " + e, file=sys.stderr)
        return 2
    today = p.get("today", dt.date.today())
    ev, notes = compute(p, today)
    if a.json:
        print(json.dumps({"today": today.isoformat(), "disclaimer": DISCLAIMER, "notes": notes,
                          "events": [{**e, "date": e["date"].isoformat()} for e in ev]}, indent=2))
    else:
        print(render_md(ev, notes, today))
    if a.ics:
        with open(a.ics, "w", encoding="utf-8", newline="") as f:
            f.write(render_ics(ev))
        if not a.json:
            print(f"\nCalendar written to {a.ics}")
    urgent = any(e["flag"] in ("PAST", "URGENT") and e["kind"] == "deadline" for e in ev)
    return 1 if urgent else 0


if __name__ == "__main__":
    sys.exit(main())
