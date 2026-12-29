---
name: visa-docs-checklist
tags: daily-life, moving, checklist
when_to_use: Lists papers for US visas. For example: "I'm afraid a paper is missing." Builds document checklists and deadline timelines for US immigration and visa steps: H-1B (cap registration, new petition, transfer, extension, amendment, layoff), O-1, F-1 OPT and STEM OPT, cap-gap, PERM and I-140, EB-2 NIW, EB-1A, I-485 adjustment of status, family I-130, I-751, I-90, N-400 naturalization, EAD renewals, visa stamping and…
license: MIT, see LICENSE. By Sumit Sakarkar, from github.com/sumit-sakarkar/visa-docs-checklist (5cacc33). Changed for Hexlop.
---

# On Hexlop's computer (this part wins over the text below)

- Copy this skill to the computer first: `get_skill` with `to_computer: true`. It is then in `~/.skills/visa-docs-checklist`.

# Visa documents and deadlines (US)

Immigration mistakes are expensive because they are usually about **dates and missing papers**, not law. This skill turns the user's situation into two things: a document checklist they can tick off, and a dated timeline of windows and deadlines. It never replaces an attorney or a school's DSO, and it says so once, plainly, at the top of every answer.

## Guardrails (apply to every answer)

1. **Open with one line:** "General information, not legal advice. Confirm with your immigration attorney, employer's counsel or DSO before you file or travel."
2. **Never tell the user they are "in status", "safe" or "eligible".** Say what the general rule is and what would change it.
3. **Fees, forms editions, processing times and policy change often.** Don't quote a fee or processing time as fact. Point to the official page (see the source list in [references/sources.md](references/sources.md)) and say "check the current amount".
4. **Escalate instead of guessing** when you see any of: prior overstay or status violation, unauthorized work, arrests or convictions, a prior visa denial or refusal, removal or deportation proceedings, a pending RFE or NOID, a J-1 two-year home residency requirement, or a gap in status. Say plainly that this needs an attorney, and still give the general checklist.
5. **Never help misrepresent facts** (backdating, fake employment, invented job duties). Decline that part.
6. **Privacy:** ask only for dates and status types. Don't ask for A-numbers, receipt numbers, passport numbers or SSNs; tell the user to keep those out of the chat.

## Workflow

### 1. Identify the process

Ask only what you can't infer. You usually need: current status (H-1B, F-1, O-1, H-4, LPR…), the step they're facing, and the key dates they know.

| User says | Process | Read |
|---|---|---|
| H-1B lottery, cap, registration, new job on H-1B, transfer, extension, amendment, laid off, 60 days | H-1B family | [references/employment-visas.md](references/employment-visas.md) |
| O-1, extraordinary ability visa | O-1A / O-1B | [references/employment-visas.md](references/employment-visas.md) |
| OPT, STEM OPT, cap-gap, unemployment days, I-20 | F-1 student work | [references/student-visas.md](references/student-visas.md) |
| green card, PERM, I-140, priority date, Visa Bulletin, NIW, EB-1, I-485, AOS, combo card | Employment green card | [references/green-card.md](references/green-card.md) |
| spouse green card, I-130, I-751 conditions, renew green card, I-90, citizenship, N-400 | Family green card / LPR / naturalization | [references/green-card.md](references/green-card.md) |
| visa stamp, DS-160, consulate, travel while pending, advance parole, re-entry | Travel and stamping | [references/travel-and-stamping.md](references/travel-and-stamping.md) |

**Done when:** you can name the process and list which dates you have and which are missing.

### 2. Compute the timeline with the script

Put the dates you have into a JSON profile and run the calculator. Don't do date arithmetic in your head: grace periods, 240-day rules and "file up to 90 days before" windows are easy to get wrong by a day.

```bash
python3 scripts/visa_deadlines.py profile.json            # markdown table
python3 scripts/visa_deadlines.py profile.json --json     # machine-readable
python3 scripts/visa_deadlines.py profile.json --ics visa-dates.ics   # calendar file
python3 scripts/visa_deadlines.py --help                  # every supported field
```

Profile fields are all optional dates (`YYYY-MM-DD`) plus a few flags, for example:

```json
{"status": "H-1B", "i94_expiry": "2027-09-30", "employment_end": "2026-12-01",
 "passport_expiry": "2027-03-15", "h1b_first_start": "2021-10-01"}
```

The script prints each date with the rule behind it, flags anything already past or within 30 days, and ends with a reminder to confirm. The rules it implements are listed in [references/deadline-rules.md](references/deadline-rules.md); read that file when the user questions a date.

**Done when:** every date the user gave appears in the timeline, or you've said why it doesn't apply.

### 3. Build the document checklist

Use the checklist for the process from the reference file. Adapt it: drop items that clearly don't apply, mark employer- or school-provided items, and add items the user's facts require (for example, name-change documents if names differ across documents). Use this shape:

```markdown
## H-1B transfer: documents

**You provide**
- [ ] Passport (valid 6+ months past the requested end date where possible)
- [ ] Most recent I-94 record (download from the CBP I-94 site)
...

**Your new employer or their attorney provides**
- [ ] Certified LCA (ETA-9035)
...
```

**Done when:** every item says who provides it, and anything time-sensitive points to its date in the timeline.

### 4. Answer in this order

1. The one-line not-legal-advice note.
2. **Most urgent first:** anything overdue or due within 30 days, in bold, with what to do this week.
3. The timeline table from the script.
4. The document checklist.
5. "Ask your attorney or DSO about:" 2–4 specific questions their facts raise.
6. Official sources to check for current fees and forms (from references/sources.md).

## Quick reference

| Situation | Rule of thumb (verify) | Script field |
|---|---|---|
| H-1B, O-1, L-1, TN, E job ends | Up to 60 days grace, or until I-94 expiry if sooner, once per validity period | `employment_end`, `i94_expiry` |
| H-1B extension filed on time, same employer | Can keep working up to 240 days past expiry while pending | `extension_filed`, `status_expiry` |
| H-1B 6-year limit | Counts from first H/L entry; time spent outside the US can be recaptured; AC21 can extend | `h1b_first_start` |
| Post-completion OPT | Apply from 90 days before to 60 days after program end | `program_end` |
| STEM OPT | Apply in the 90 days before OPT EAD expires | `opt_ead_end` |
| OPT unemployment | 90 days total on OPT, 150 including STEM OPT | `opt_start`, `unemployment_days_used`, `on_stem_opt` |
| PERM approved | File I-140 within 180 days | `perm_certified` |
| Conditional green card | File I-751 in the 90 days before it expires | `conditional_gc_expiry` |
| 10-year green card | File I-90 up to 6 months before expiry | `green_card_expiry` |
| Naturalization | File N-400 up to 90 days before the 5-year (or 3-year) mark | `lpr_since`, `married_to_usc` |
| EAD renewal | File up to 180 days before expiry | `ead_expiry` |

## Checklist before you answer

- [ ] Not-legal-advice line at the top
- [ ] Escalation flags checked (guardrail 4)
- [ ] Dates come from the script, not mental math
- [ ] No fee or processing time stated as fact
- [ ] Every checklist item says who provides it
- [ ] Official sources listed
