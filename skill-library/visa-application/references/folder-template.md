# Application Folder Template

## Naming convention

Each new application gets its own folder:

```
{country}-{visa-type}-{YYYYMMDD}
```

Examples:
- `Australia-600-Tourist-20260429`
- `Japan-Tanki-Tourism-20260501`
- `USA-B1B2-20260615`
- `Schengen-France-Tourism-20260710`

`{YYYYMMDD}` is the **date the application work began** (not submission date, not entry date).

---

## Standard structure

```
applications/{country}-{visa-type}-{YYYYMMDD}/
│
├── README.md                  # Full checklist + status tracker (rendered from assets/readme-template.md)
│
├── 01-required/                # 🔴 Required items
│   ├── 01-passport/
│   ├── 02-visa-photo/
│   ├── 03-application-form/
│   ├── 04-bank-statement/
│   ├── 05-employment-letter/
│   └── ... (per the Stage 4 checklist)
│
├── 02-recommended/             # 🟡 Highly recommended items
│   ├── invitation-letter/      # Includes Skill-drafted versions and final signed file
│   ├── itinerary-statement/
│   ├── cover-letter/
│   ├── travel-bookings/
│   └── ...
│
├── 03-optional/                # 🟢 Optional items
│   ├── travel-history/
│   ├── asset-proof/
│   └── ...
│
├── research/                   # Stage 2 research archive
│   ├── research-summary.md     # Main research report (with citations)
│   └── snapshots/              # Optional: WebFetch snapshots of key official pages
│
└── submission/                 # Stage 6 submission artifacts
    ├── screenshots/             # Per-page screenshots + Skill verification logs
    ├── confirmation-{date}.png  # Submission confirmation screen
    └── submission-log.md        # Submission time, case number, fee paid
```

---

## Creation command

The Skill runs this in Stage 4:

```bash
APP_DIR="/Users/o2htea/Documents/VISA APPLICATION SKILL/applications/{country}-{visa-type}-{YYYYMMDD}"

mkdir -p "$APP_DIR"/{01-required,02-recommended,03-optional,research,submission}
mkdir -p "$APP_DIR/research/snapshots"
mkdir -p "$APP_DIR/submission/screenshots"
```

Subfolders (e.g., `01-passport/`, `invitation-letter/`) are created based on the actual Stage 4 checklist:

```bash
mkdir -p "$APP_DIR/01-required/01-passport"
mkdir -p "$APP_DIR/01-required/02-visa-photo"
# ... (specific to the current checklist)
```

---

## Recommended file naming (tell the user)

```
01-passport/
  passport-bio-page.pdf         # Bio page scan
  passport-visa-pages.pdf       # Pages with prior visas

05-employment-letter/
  employment-letter-zh.pdf      # Original Chinese version
  employment-letter-en.pdf      # English translation
  employment-letter-stamped.jpg # Photo of the sealed paper version (if hardcopy)

invitation-letter/
  invitation-letter-draft-v1.md # Skill-drafted v1
  invitation-letter-draft-v2.md # User-edited v2
  invitation-letter-final.pdf   # User-signed final, converted to PDF
```

Not enforced — but consistent naming makes the Stage 5 scan more accurate.
