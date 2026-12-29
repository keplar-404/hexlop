# Stage 5 — File Sort & Compliance Check

## Goal

After the user drops files into the application folder: scan them, identify each, validate compliance, and update the README status. Re-entrant — run as many times as needed until everything is complete and compliant.

---

## Workflow

### 1. Scan the folder

```bash
APP_DIR="/Users/o2htea/Documents/VISA APPLICATION SKILL/applications/<specific-subfolder>"
ls -laR "$APP_DIR"
```

Get the relative paths and sizes of all files. Prioritise files added or modified since the last scan.

### 2. Identify each file

For each file use `Read` (PDF / image / docx all supported):

```
Read the content
↓
Determine which checklist item from README it corresponds to
↓
Determine whether it's in the right bucket (required / recommended / optional)
↓
Run compliance checks (see below)
↓
Update README status
```

If you can't identify what a file maps to → ask: "`xxx.pdf` looks like [guess], but I'm not sure. Which checklist item is this — or something else?"

### 3. Compliance checklist (per file category)

#### A. Passport
- [ ] Bio page is complete (photo, name, passport number, validity)
- [ ] ≥ 6 months remaining (from intended entry date)
- [ ] Has blank visa pages (typically ≥ 1–2)
- [ ] Scan is clear, no glare / fold obstructing fields
- [ ] Colour scan, not black-and-white
- [ ] Visa pages, if included, show entry / exit stamps (used to evidence travel history)

#### B. Visa photo
- [ ] Dimensions match destination spec (e.g., AU 35×45mm, US 2×2 inches, Schengen 35×45mm) — defer to Stage 2 result for the actual spec
- [ ] Background colour correct (most countries white, some blue, a few specific shades)
- [ ] Photo taken ≤ 6 months ago
- [ ] No glasses (unless allowed by the country's rules)
- [ ] Neutral expression, mouth closed
- [ ] Head occupies the correct fraction of the frame

#### C. Bank statement
- [ ] Bank seal (red stamp / edge stamp / anti-counterfeit mark)
- [ ] Time span sufficient (typically 6 months)
- [ ] Balance adequate (cross-check against destination budget)
- [ ] **No suspicious lump-sum deposits** (large unexplained inflows in the last 1–3 months suggest "statement padding" and warrant a written explanation)
- [ ] Bilingual / requires translation (per destination requirement)

#### D. Employment letter
- [ ] On company letterhead
- [ ] Includes: applicant name, ID number, hire date, role, monthly pre-tax salary
- [ ] Includes: company address, phone, business-licence number
- [ ] Explicit statement that the company has approved the leave, with start and end dates
- [ ] Company seal (red stamp)
- [ ] HR or responsible-person signature, with phone
- [ ] Translation / notarization needed?

#### E. Invitation letter
- [ ] Inviter's full info (name, ID / residency number, address, phone, email, occupation, relationship)
- [ ] Invitation period precise to the day
- [ ] Invitation purpose stated clearly
- [ ] Hosting and financial arrangements explicit
- [ ] Inviter's handwritten signature + date
- [ ] **All `【NEEDS USER INPUT: xxx】` markers in the draft have been cleared**

#### F. Relationship proof
- [ ] All relevant household-register pages
- [ ] Birth-certificate notarization / marriage certificate (translation/notarization where required)
- [ ] Joint photos, chat history, money transfers (if applicable)
- [ ] Within validity period if applicable (some countries require birth notarization within 6 months)

#### G. Travel bookings (flight / hotel)
- [ ] Includes applicant's name, dates, cities
- [ ] Paid vs locked reservation (some countries accept unpaid bookings)
- [ ] Dates match the itinerary statement

#### H. Translations
- [ ] Certified translation (NAATI / notarized translator / embassy-approved firm)
- [ ] Translation firm seal + translator signature + translator credential number
- [ ] One-to-one correspondence with originals (no missing pages)

---

## 4. Moving misplaced files

If a file is in the wrong bucket, **don't** silently `mv`. Tell the user first:

> "I found `02-recommended/passport-scan.pdf`, which should be in required. May I move it to `01-required/`?"

After confirmation, run `mv`.

---

## 5. Update README.md status

Each checklist item has one of these states:

| Marker | Meaning |
|---|---|
| `⬜ not submitted` | Default |
| `✅ collected & compliant` | File present and passes all checks |
| `⚠️ collected, needs fix` | File present but has issues (specifics in notes) |
| `❌ non-compliant, redo` | Serious issue (expired, wrong spec) |
| `🚫 N/A` | Not needed for this applicant's situation |

After each Stage 5 run, write the new state back to the corresponding row in README.md.

---

## 6. Output overall progress

```
📊 Status:

🔴 Required: 6 / 8
   ✅ Passport
   ✅ Visa photo
   ✅ Application form
   ⚠️ Bank statement: a 500,000 RMB lump-sum deposit was found in the last
       month — recommend adding a "source-of-funds statement" to explain it
   ❌ Employment letter: missing company seal; HR phone not filled in
   ⬜ Invitation letter
   ⬜ Travel booking (flight)
   ⬜ Travel booking (hotel)

🟡 Recommended: 1 / 4
🟢 Optional: 0 / 3

Suggested next steps:
1. Reissue the employment letter (missing seal + phone)
2. Prepare a source-of-funds statement to explain the lump-sum deposit
3. Complete the flight + hotel bookings
4. Ready to draft the invitation letter? Let me know when you have the
   inviter's information.
```

---

## Guardrails

- **Do not assume**: when a file's mapping is unclear, **ask**, don't guess
- **No destructive `mv` / `rm`**: any move requires user confirmation
- **Do not modify uploaded content**: read only; never write back to the original file
- **Do not persist identification numbers in memory**: the applicant's passport number, bank account, etc. are sensitive
