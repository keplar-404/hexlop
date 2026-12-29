# Rules behind the calculator

Each row is the general rule `scripts/visa_deadlines.py` applies, with its legal source. Exceptions exist for almost every row; these are starting points for a conversation with an attorney or DSO, not conclusions.

| Rule ID | What the script computes | General rule | Source |
|---|---|---|---|
| R-PASSPORT | Expiry minus 6 months; expiry | Many visas need a passport valid 6 months past the stay (some countries are exempt). I-94 and petition end dates can be cut short to passport expiry. | 8 CFR 214.1(a)(3); State Dept "six-month club" list |
| R-I94 | I-94 end date | Authorized stay ends on the I-94 date, not the visa stamp date. | 8 CFR 214.1 |
| R-GRACE | Employment end + 60 days, capped at the I-94 date | Up to 60 consecutive days, once per authorized validity period, for E-1, E-2, E-3, H-1B, H-1B1, L-1, O-1 and TN. | 8 CFR 214.1(l)(2) |
| R-EXT-EARLY | Status end − 6 months | USCIS generally accepts H-1B extension petitions up to 6 months before the requested start. | 8 CFR 214.2(h)(9)(i)(B), USCIS Form I-129 instructions |
| R-240 | Status end + 240 days | Work continues with the same employer for up to 240 days while a timely-filed extension is pending. | 8 CFR 274a.12(b)(20) |
| R-6YR | First H/L day + 6 years + recaptured days | H-1B maximum is 6 years; days outside the US can be recaptured. | INA 214(g)(4); 8 CFR 214.2(h)(13)(iii) |
| R-AC21-106 | 6-year date − 365 days | 1-year extensions past 6 years need PERM or an I-140 filed at least 365 days earlier. An approved I-140 with an unavailable priority date allows 3-year extensions instead (AC21 104(c)). | AC21 §106(a), §104(c); 8 CFR 214.2(h)(13)(iii)(D)-(E) |
| R-OPT | Program end − 90 days to + 60 days | Post-completion OPT I-765 window; also within 30 days of the DSO recommendation. | 8 CFR 214.2(f)(11)(i)(B) |
| R-STEM | OPT EAD end − 90 days; OPT EAD end; + 180 days if filed on time | STEM OPT must be filed before the OPT EAD expires, within 90 days before it, and within 60 days of the DSO recommendation. A timely filing extends work authorization up to 180 days. | 8 CFR 214.2(f)(11)(i)(C); 8 CFR 274a.12(b)(6)(iv) |
| R-UNEMP | Today + days left, if unemployed now | 90 days of unemployment on post-completion OPT; 150 in total with STEM OPT. | 8 CFR 214.2(f)(10)(ii)(E) |
| R-CAPGAP | April 1 after the requested October start | F-1 status and work authorization extend until April 1 of the fiscal year for which H-1B status is requested, if the petition is still pending (since the January 2025 rule; previously October 1). | 8 CFR 214.2(f)(5)(vi) as amended in 2025 |
| R-PERM | PERM approval + 180 days | An approved labor certification is valid for 180 days. | 20 CFR 656.30(b) |
| R-AC21-204J | I-485 filing + 180 days | After 180 days pending, with an approved I-140, a same-or-similar job change is possible (Supplement J). | INA 204(j); 8 CFR 245.25 |
| R-EAD | EAD expiry − 180 days; expiry | USCIS accepts most EAD renewals up to 180 days early. Automatic extension rules have changed several times; check the current rule. | USCIS I-765 instructions |
| R-I90 | Green card expiry − 6 months | File I-90 to renew a 10-year card within 6 months of expiry. Permanent resident status doesn't expire with the card. | USCIS I-90 instructions |
| R-I751 | Conditional card expiry − 90 days; expiry | A joint petition to remove conditions is filed in the 90 days before the second anniversary. | 8 CFR 216.4(a) |
| R-N400 | Resident since + 5 (or 3) years − 90 days | USCIS accepts the N-400 up to 90 days before the continuous-residence requirement is met. | INA 316(a), 319(a); 8 CFR 334.2(b) |

## What the calculator does not do

- Judge eligibility or status. A computed date doesn't mean the person is in status.
- Count days precisely for physical-presence or continuous-residence tests (trips abroad need a separate tally).
- Track the Visa Bulletin. Priority dates move monthly; check travel.state.gov.
- Handle J-1, asylum, TPS, DACA, U/T visas or removal cases. Those need an attorney.
