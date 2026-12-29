# Sources of veterinary post ideas

Where posts come from, how often, in what format, and what to do when a site
refuses a script. Checked 2026-11-19 from a US server and re-checked
2026-12-04 (same results unless said); the HTTP status is what a plain script
got that day.

Contents
- FDA Recalls RSS, pet food and animal drugs (daily, automatic)
- NWS alerts for your zone (several times a day, automatic)
- Monthly parasite and seasonal table (monthly, in this bundle)
- CAPC parasite maps (monthly, manual)
- FDA animal and veterinary pages (manual)
- openFDA animal and veterinary adverse events (quarterly)
- AVMA pages and observances (manual)
- Your own sources
- Manual fallback for any source

## FDA Recalls RSS, pet food and animal drugs (daily, automatic)

- **What:** FDA's "Recalls, Market Withdrawals and Safety Alerts" feed. One
  feed for human food, drugs, devices, cosmetics and animal products; the
  bundle keeps pet food, treats and animal drug items by keyword.
- **URL:** `https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/recalls/rss.xml`
  (RSS 2.0, free, no key; **HTTP 200** on 2026-11-19, 20 items).
- **Format:** `<item>` with `title`, `link`, `description` (the start of the
  company announcement, cut at about 300 characters, often mid-word),
  `pubDate`. The full notice, with all lots and dates and the FDA status
  ("This recall has been completed and FDA has terminated this recall"), is
  on the item's page (HTTP 200 on 2026-11-19 for the Elite Treats page).
- **Parser:** `lib/feeds/fda_recalls.py`: `parse`, then
  `filter_items(items, PET, EXCLUDE_PET)`. The keyword list catches "dog",
  "cat", "pet", "canine", "feline", "veterinary", "horse" in the title or
  summary; it excludes "hot dog", "corn dog", "catfish".
- **Known gaps:** keywords are keywords. On 2026-11-19 the live feed's one
  animal item was "Laub's Feeding & Cubing, Inc. Voluntary Recalls Grade A Mini
  Hay Cubes" (Nov 10, 2026); the filter now matches hay cubes, horses,
  rabbits and livestock feed, but read the whole feed by eye once a week, or
  use the FDA animal recalls page below.
- **Saved copies for the bundle's own tests** (not for planning): the live
  feed of 2026-11-19 (no pet item), and `fda-recalls-pet.xml`, the
  same feed as archived by the Wayback Machine on 2026-03-12
  (`https://web.archive.org/web/20260312134630/https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/recalls/rss.xml`),
  trimmed to 5 of its 20 items, text unchanged: three pet items (GO Raw LLC,
  Quest Cat Food expansion, Feb 26, 2026; Elite Treats LLC, Chicken Chips for
  Dogs, Feb 24, 2026; Go Raw, LLC, Quest Cat Food freeze-dried nuggets, Feb 17,
  2026) and two human food items.
- **Used by:** `vet-pet-risk-radar` and the autopilot (items from the last 3
  days).
- **Say it right:** quote the company, product, lots and reason exactly; link
  the notice; name no other brand.

## NWS alerts for your zone (several times a day, automatic)

- **What:** active National Weather Service alerts. The radar uses heat
  (Heat Advisory, Extreme Heat Warning or Watch; "Excessive Heat" in older
  alerts) and cold (Extreme Cold Warning or Watch, Cold Weather Advisory,
  Freeze Warning; NWS retired the Wind Chill and Hard Freeze names on
  2024-10-01, so they appear only in older alerts).
- **URL:** `https://api.weather.gov/alerts/active?zone=<zone>` or
  `?area=<state>` (GeoJSON, free, no key, a User-Agent required; **HTTP 200**
  on 2026-11-19 and 2026-12-04 for `area=PR`). For people, link
  `https://www.weather.gov`: the old alerts site `alerts.weather.gov` was shut
  down on 2025-12-02 (NWS Service Change Notice 25-73) and no longer
  resolves. Find your zone:
  `https://api.weather.gov/points/<lat>,<lon>` (the `forecastZone` field) and
  save it as `nws_zones` in the profile.
- **Parser:** `lib/feeds/nws_alerts.py`: `parse(raw)` gives event, headline,
  zones (UGC codes), onset, ends, sender, instruction.
- **Saved copy for the bundle's own tests:** three real updates
  of one Heat Advisory by NWS San Juan PR on 2026-11-14 for zones
  PRZ001-PRZ013 and VIZ001-VIZ002. The radar makes one post from the three.
- **Used by:** `vet-pet-risk-radar` and the autopilot (cron three times a day).
- **Say it right:** name the event and its end time as NWS states them; no
  temperatures the alert does not contain.

## Monthly parasite and seasonal table (monthly, in this bundle)

- `shared/references/seasonal-risks.json`: for each month and region (north, south,
  tropical) a theme and three reminders, with the source of each (CAPC
  general guidelines, last updated April 2025: year-round broad-spectrum
  parasite control; AVMA pet care pages; ASPCA Animal Poison Control foods to
  avoid). Qualitative only: no prevalence numbers.
- Used by the radar (first week of the month) and the planner.

## CAPC parasite maps (monthly, manual)

- `https://capcvet.org/maps/` (HTTP 200 on 2026-11-19): county prevalence
  maps and forecasts for heartworm, Lyme disease, ehrlichiosis and
  anaplasmosis. A public API is not verified and the terms were not checked
  for scripts, so the bundle does not scrape it. The owner opens the map,
  reads the county row, and pastes it with the date if a post should cite it.
- CAPC guidelines: `https://capcvet.org/guidelines/general-guidelines/`
  (HTTP 200).

## FDA animal and veterinary pages (manual)

- Animal recalls and withdrawals:
  `https://www.fda.gov/animal-veterinary/safety-health/recalls-withdrawals`
  (HTTP 200). A second look when the RSS keywords miss an item.
- Outbreaks and advisories:
  `https://www.fda.gov/animal-veterinary/news-events/outbreaks-and-advisories`
  (no answer within 30 s from our server on 2026-11-19; HTTP 200 on
  2026-12-04; if it stalls, open it in a browser).
  FDA advisories (for example, a pet food linked to illness) are not always
  recalls; quote them the same way.

## openFDA animal and veterinary adverse events (quarterly)

- `https://api.fda.gov/animalandveterinary/event.json` (JSON, free; HTTP 200
  on 2026-11-19). Reports lag by months: good for an explainer on a drug class
  ("what owners report about flea and tick products"), never breaking news,
  never a dose. A report is not proof the drug caused the event; say so.

## AVMA pages and observances (manual)

- AVMA pet care pages (walking in heat and cold, pets in vehicles, holiday
  safety): `https://www.avma.org/resources-tools/pet-owners/petcare`. avma.org
  answered scripts with a bot check on 2026-11-19 and 2026-12-04 (HTTP 200
  with an empty challenge page); the bundle read Internet Archive copies.
  Open in a browser.
- National Pet Dental Health Month, every February (AVMA):
  `https://www.avma.org/events/national-pet-dental-health-month`.
- AVMA Principles of Veterinary Medical Ethics (confidentiality):
  `https://www.avma.org/resources-tools/avma-policies/principles-veterinary-medical-ethics-avma`.

## Your own sources

- Patients, only with a `consent.md` entry (asset, date, scope, expiry): no
  owner surname, address or microchip.
- Staff pets, new equipment, rescue and shelter partners, vaccine clinics,
  holiday hours (federal holidays for any year:
  `https://date.nager.at/api/v3/PublicHolidays/<year>/US`, parser
  `lib/feeds/holidays.py`).
- Questions clients asked this week (anonymized): the best education posts.
- Your facts in `facts.md` (species you see, certifications, years open).

## Manual fallback for any source

If a site refuses scripts or the feed changes shape:
1. Open the page in a browser.
2. Copy the notice, alert or row you need and paste it into the chat, or save
   the file and give the path.
3. The skill quotes what you pasted exactly, with the date you say it was
   published. Nothing is filled in from memory.
