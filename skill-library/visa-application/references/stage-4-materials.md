# Stage 4 — Materials Checklist Generation

## Goal

Convert the official material requirements found in Stage 2 into an executable three-tier checklist + a folder layout on disk.

---

## Three-tier classification

### 🔴 Required
Materials the official site explicitly lists as "must submit". **Missing one = rejected at intake or refused.**

How to identify:
- Listed under "Required documents" on the official site
- Items the application form itself requires as attachments
- Online form fields marked "required upload"

### 🟡 Highly Recommended
Materials marked "should provide" or "if applicable, please provide". **Materially affect approval rate** but absence won't immediately reject the application.

How to identify:
- "Recommended documents" or "Supporting documents you may provide" sections
- Items frequently cited in refusal reasoning over the years
- Items the official site lists under "Strengthen your application"

### 🟢 Optional / Nice-to-have
Not officially required, but valuable for medium- or high-difficulty applications.

Examples:
- Detailed itinerary (tourist visas)
- Historical proof of return (compensating for a blank passport)
- Inviter's current-year tax statement (strengthens visiting-family funds case)
- Asset proof (property deed, vehicle registration)

---

## Acquisition tags

Tag each item so the user knows how to obtain it:

| Tag | Meaning | User action |
|---|---|---|
| `[original]` | User already has it; just scan / photograph | Drop into the corresponding bucket |
| `[third-party-issued]` | Needs to be issued by an institution | Skill provides request scripts; user obtains it |
| `[🖋 Skill-drafted]` | User provides facts; Skill drafts | Enter Stage 4b |
| `[photo-spec]` | Specific photo specification (visa photo) | Skill gives the spec; user takes the photo |

---

## Generic skeletons (replace per Stage 2 results each time)

> ⚠ These are skeletons. Always defer to the official checklist captured in Stage 2. The skeleton exists so you don't forget categories.

### Tourist visa skeleton
- 🔴 Valid passport (≥ X months remaining) `[original]`
- 🔴 Visa photo (spec varies by country) `[photo-spec]`
- 🔴 Application form (online / paper) `[original]`
- 🔴 Proof of funds (bank statements, deposit certificate) `[third-party-issued]`
- 🔴 Employment letter / school enrollment proof `[third-party-issued]` `[🖋 Skill-drafted draft]`
- 🟡 Travel bookings (flight + hotel; some countries accept unpaid bookings) `[original]`
- 🟡 Travel itinerary statement `[🖋 Skill-drafted]`
- 🟡 Cover letter `[🖋 Skill-drafted]`
- 🟢 Historical visa scans `[original]`
- 🟢 Asset proof `[third-party-issued]`

### Visiting-family / friends visa skeleton
- All core tourist items, plus
- 🔴 Invitation letter `[🖋 Skill-drafted (when user = applicant) / inviter-provided (when user = inviter)]`
- 🔴 Inviter's identity proof (passport / residence card / citizenship) `[original]`
- 🟡 Relationship proof (household register, birth certificate notarization, marriage certificate, joint photos) `[original]`
- 🟡 Inviter's local residence proof (property deed / lease / utility bill) `[original]`
- 🟡 Inviter's income / sponsorship-capacity proof `[third-party-issued]`

### Business visa skeleton
- Core tourist items, plus
- 🔴 Inviting party's invitation letter `[third-party-issued or 🖋 drafted]`
- 🔴 Home-country employer's dispatch letter `[🖋 drafted, sealed by employer]`
- 🟡 Background description of the business relationship `[🖋 drafted]`
- 🟡 Conference invitation / agenda `[third-party-provided]`

### Short-term study visa skeleton (not long-term student)
- Core tourist items, plus
- 🔴 School admission letter / enrollment proof `[third-party-issued]`
- 🔴 Tuition payment receipt `[original]`
- 🟡 Study plan statement `[🖋 drafted]`
- 🟡 Custody arrangement (for minors) `[🖋 drafted + third-party notarization]`

---

## Standardised entry per item

Each checklist entry follows this structure:

```markdown
### 🔴 1. Valid passport [original]
- **Purpose**: identity verification, visa label placement
- **Spec**: ≥ 6 months remaining validity (from intended entry date); ≥ 1 blank visa page
- **Source citation**: [source: <official url>, fetched YYYY-MM-DD]
- **Common mistakes**: insufficient remaining validity, no blank pages, damaged passport
- **Storage location**: `01-required/01-passport/`
```

---

## Folder creation command

Use `Bash` to create the structure in one shot (absolute path):

```bash
APP_DIR="/Users/o2htea/Documents/VISA APPLICATION SKILL/applications/{country}-{visa-type}-{YYYYMMDD}"
mkdir -p "$APP_DIR"/{01-required,02-recommended,03-optional,research,submission}
```

Write the Stage 2 research summary to `$APP_DIR/research/research-summary.md`.

Render the README from `assets/readme-template.md` and write it to `$APP_DIR/README.md`.

---

## Telling the user

End the output with:

```
📁 Your application folder is ready:
/Users/o2htea/Documents/VISA APPLICATION SKILL/applications/Australia-600-Tourist-20260429/

It contains:
- README.md          full checklist and status tracker
- 01-required/       drop the red items here
- 02-recommended/    drop the yellow items here
- 03-optional/       drop the green items here (optional)
- research/          policy research archive
- submission/        for submission screenshots and confirmations

🖋 The following items I can help draft (you provide facts; you sign):
1. Invitation letter (visiting family)
2. Cover letter
3. Travel itinerary statement

Where would you like to start? Or you can drop existing files into the
folder first, and we'll validate everything once you have what you have.
```
