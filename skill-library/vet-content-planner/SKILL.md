---
name: vet-content-planner
tags: pets, vet, content
when_to_use: Plans a month of clinic posts. For example: "Our clinic never posts." Monthly social media content calendar for a veterinary clinic or animal hospital: first-run interview (species, area, NWS zone, networks, voice, consent habits) saved as memory, then a month of posts from Pet Dental Health Month, July 4 lost pets, holiday toxic foods, tick and heartworm season, recall and heat days and 100+ veterinary post ideas,…
license: MIT, see LICENSE. By Serge Bulaev, from github.com/sergebulaev/veterinary-social-media-skills (339d959). Changed for Hexlop.
---

# On Hexlop's computer (this part wins over the text below)

- Copy this skill to the computer first: `get_skill` with `to_computer: true`. It is then in `~/.skills/vet-content-planner`.

# Veterinary Social Media Skills: content planner

A month of posts for one veterinary clinic: what to post, when, on which
network, in which format, and where each idea comes from. The first run is a
short interview that fills the business memory; every later run plans from it.

## When to use

- "content calendar for my veterinary clinic", "what should I post this month",
  "plan December", "social media plan for a veterinary clinic".
- First time with this bundle: it runs the interview first.
- Not for writing a single post (use `vet-post-writer`), and not for the
  data-triggered post of the day (use `vet-pet-risk-radar`).

## Memory

Memory is the first of these folders that exists: (1) `./veterinary-memory/` in
the current working folder; (2) `memory/` inside this bundle, only when it is a
git clone (`.git` next to it); (3) the plugin setting `memory_dir`, which reads
`${user_config.memory_dir}` here, or the `VETERINARY_MEMORY_DIR` environment variable,
skipped when empty, still a literal `${...}`, or not an absolute path; (4)
`${CLAUDE_PLUGIN_DATA}/memory`, skipped when literal; (5) no disk: chat mode,
one file in the project, handed back when it changes. Never write under the
plugin's own folder. If nothing exists, offer to create `./veterinary-memory/`
from `memory.example/`. Start every task by printing `memory: <absolute path>`.
Full rules: `shared/references/memory.md`.

## Input

- The month (default: next month) and the networks (default: `profile.md`).
- How many posts a week (default: the cadence table below).
- Anything already booked: events, launches, closures, promotions.

## Output

1. One line: `memory: <path>`.
2. A table, one row per post: date (local), network(s), pillar, idea, source
   (feed, calendar date, or the owner's own news), format, card kind or photo.
3. Under it, the three posts that matter most this month, with a first line.
4. The month file `veterinary-memory/plan-YYYY-MM.md` (same table) and new
   ideas appended to `ideas.md` as `proposed`.
5. One closing line: `learned: ...`.

## Steps

1. **Memory.** Resolve the folder and print it. If `profile.md` is still the
   template, run the interview (below) and stop after writing the answers,
   unless the owner also asked for the plan in the same message.
2. **Rules and lessons.** Read `rules.md`, `lessons.md` (candidates are soft
   preferences, promoted rules are hard), `ideas.md` (do not repeat a
   `declined` idea; do not reuse an idea `used` in the last 90 days).
3. **Dated hooks.** From `shared/references/calendar.md`, take the month's
   dates that fit this business (state and audience from the profile).
4. **Data hooks.** From `shared/references/sources.md`, list which feeds will
   produce posts this month and on which days (the signature post days come
   from `vet-pet-risk-radar`; plan the slot, not the numbers). Never put a
   number in the plan that you have not fetched: write "recall post if the FDA
   feed has one", not a guessed product or lot. Recall and heat posts cannot be
   dated in advance: plan two open "radar" slots a week and fill them on the day.
5. **Evergreen.** Fill the rest from `shared/references/post-ideas.md`, matched
   to the business's pillars and to what the owner said they want more of.
6. **Balance.** Mix pillars across the month (see cadence). No two
   promotional posts in a row. At least one post per week that is pure help.
7. **Compliance pre-check.** For each idea, note the rule it will need
   (`shared/references/compliance.md`), so the writer is not surprised: the
   plan names it ("needs the license line", "no client photo without consent").
8. **Write files**, show the table, end with `learned:`.

## The interview (first run only)

One message, numbered, skippable questions:

1. Clinic name, the lead veterinarian's name as licensed, your phone, and where clients go after hours.
2. City, state, ZIP codes you serve; your NWS forecast zone if you know it (we can look it up from your address).
3. Species you see (dogs, cats, exotics, horses, farm animals) and any focus (dentistry, surgery, fear free, shelter medicine).
4. How you collect owner consent for patient photos today (form, verbal, none yet). The bundle keeps a ledger in `consent.md`.
5. The line you want under every health post (default: "General pet health information, not advice for your pet. Worried? Call us or your own veterinarian.").
6. Networks you use (Facebook, Instagram, TikTok, Nextdoor...) and how often you want to post.
7. Who you want to reach: new puppy and kitten owners, senior pets, cat owners, rescues and shelters, horse owners.
8. Paste 2-3 posts or client emails you wrote, so drafts sound like you.
9. Words or topics you never want in a post (euthanasia, prices, a competitor, graphic photos).


Write answers into `profile.md` and `voice.md`; anything skipped stays
`[confirm]`. Say in one line what each missing answer blocks.

## Cadence (default; the owner's choice wins)

| Network | Posts a week | Best for |
|---|---|---|
| Facebook | 3-4 | local pet owners, recalls and heat alerts the same day, events |
| Instagram | 2-3 | patients (with consent), staff pets, checklist cards |
| TikTok / Reels | 1-2 | short vet explainers, behind the scenes without graphic images |
| Nextdoor / Threads / X / Bluesky | 1-2 | the recall or heat line with the source link |


## Pillars

- **Pet risk today** (Pet Risk Radar: recalls, heat and cold, parasites): the reason to follow you.
- **Prevention and education** (dental, vaccines, parasites, nutrition, toxic foods, senior care): saves and shares.
- **Patients and people** (patient of the week with consent, staff pets, rescue partners): trust.
- **Clinic news and proof** (hours, new equipment, events, your own facts from `facts.md`): bookings.


## Veterinary planning notes

- **Seasonal table.** `shared/references/seasonal-risks.json` holds the month's
  reminders for the clinic's `parasite_region` (north, south, tropical); the
  CAPC county maps (capcvet.org/maps) are checked by hand, never scraped.
- **Consent first.** For each patient story in the plan, name the
  `consent.md` entry (C-001...) or mark the row "needs consent".
- **Weekly mix.** At least one prevention post, one people or patient post
  (with consent) and one open radar slot.

## Hard rules

- Plans name sources, not numbers. A number appears only in the writer's post,
  after it was fetched.
- No idea that depends on a client, patient or member story without a line in
  `consent.md`.
- Dates are local to `timezone` in the profile; say the timezone in the table.
- Voice rules: `shared/references/voice-rules.md` (no em dashes in any first line).

## Anti-patterns

- A calendar of "national days" that have nothing to do with the business.
- Filling every day: two strong posts beat five filler posts.
- "Post about recalls" without saying which source and which day.
- A patient-of-the-week slot with no `consent.md` entry behind it.
- Pet Dental Health Month in March, July 4 lost-pet tips on July 5: check
  `shared/references/calendar.md` for the day the hook is useful.

## Resources

- `shared/references/calendar.md`, `shared/references/sources.md`,
  `shared/references/post-ideas.md`, `shared/references/compliance.md`
- `shared/references/memory.md`, `shared/references/precedence.md`

## Related skills

- `vet-post-writer`: writes, checks and drafts each post of the plan.
- `vet-pet-risk-radar`: Pet Risk Radar, the data-triggered post.

License: MIT.
