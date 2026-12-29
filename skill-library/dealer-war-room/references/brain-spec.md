# Brain spec (how every Dealer War Room brain is built)

Every advisor brain lives in `brains/<slug>/` inside this skill. The always-loaded core is `_hot.md`, `frameworks.md`, `positions.md`, `principles.md`, `voice.md` (and `dealership-lens.md` when present) (what a seat reads first), so those files must stay compact and high signal. Longer material (`case-studies.md`, `contradictions.md`, `sources.md`) is read on demand.

## Files

| File | Purpose | Target size |
|---|---|---|
| `_hot.md` | One-page cheat sheet: pillar, the question the seat owns, worldview, 6 to 8 decision rules, first frameworks, decision loop, signature questions, voice cheat sheet. Read first, every time. | 500 to 900 words |
| `profile.md` | Professional background, roles, dates. Facts only, each with a source id. | 200 to 500 words |
| `principles.md` | Core beliefs, each tagged and sourced. | 400 to 1,000 words |
| `frameworks.md` | Named or clearly recurring decision frameworks: what it is, parts, when to use, how to score an option with it, sources. | 600 to 1,500 words |
| `positions.md` | Documented positions on topics a dealership council will hit (staffing, technology, pricing, customer experience, AI, marketing, inventory, etc.). | 400 to 1,200 words |
| `case-studies.md` | Specific public examples the person has told or that are documented about their work. | 300 to 1,000 words |
| `decision-style.md` | Preferred evidence and metrics, typical tradeoffs, how they challenge other advisors, where their expertise is limited. | 300 to 700 words |
| `contradictions.md` | Tensions, changed views, known limits, and where the lens misfires. | 150 to 500 words |
| `voice.md` | How they talk: sentence shape, cadence, phrases verified in sources, what they avoid. Used to write in their style, never to fake quotes. | 200 to 500 words |
| `sources.md` | Table of every source: `| ID | Title | Publisher / outlet | URL | Date | Type | Accessed |`. IDs are `S001`, `S002`... scoped to this brain. Mark sources that could not be fetched in full. | as needed |

## Evidence tags (required on every substantive claim)

- `[DOCUMENTED S004]`: directly supported by a source you actually read.
- `[INFERRED S004, S007]`: a reasonable interpretation of documented principles.
- `[SPECULATIVE]`: weakly supported extrapolation. Use sparingly and only where the council needs it.

## Quote rules (hard)

- A direct quote goes in double quotes followed by its source id, e.g. "Speed to lead matters more than the script." (S004). It must be copied verbatim from text you actually fetched in this session. If you are not certain the words are exact, paraphrase without quote marks.
- Prefer short excerpts (under 40 words). Never reproduce long passages.
- Never attribute a guest's or interviewer's words to the brain's subject. For podcasts with guests (Car Dealership Guy especially), say who said it.
- Do not invent sources, dates, URLs, titles, statistics, or quotes to fill a quota. Fewer real sources beat more fake ones.
- If a source was only partly accessible (paywall, video without transcript), say so in `sources.md` and do not quote from the inaccessible part.
- Do not bypass paywalls or scrape restricted content.

## Seat framing

These are unofficial simulations built from public work. The brain must not imply the person participates in, approves, or endorses Dealer War Room. Write in plain English. No em dashes.
