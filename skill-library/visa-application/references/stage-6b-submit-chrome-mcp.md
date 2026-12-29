# Stage 6 Mode B — Chrome MCP Semi-Automated Form Filling

## Goal

Use the Claude in Chrome extension's MCP tools to assist the user in filling out the visa form. **Sensitive fields are still typed by the user manually.**

---

## Pre-flight check

Before starting Mode B, verify the extension is connected:

```
mcp__Claude_in_Chrome__list_connected_browsers
```

If not connected:

```
The Claude in Chrome extension isn't installed / connected.

Mode B requires this extension to assist with form filling on the visa
site. Please:
1. Install the Claude in Chrome extension (search the Chrome Web Store)
2. Sign in and connect to this Claude
3. Tell me "connected" when ready, and we'll continue.

If you'd rather not install it, switch to **Mode A: manual + screenshot
verification** — I'll walk you through with the screenshot protocol.
```

---

## Workflow

### 1. Navigate to the form

```
mcp__Claude_in_Chrome__navigate → visa application portal entrance
```

Have the user log in (the user types the password themselves; the Skill never participates).

### 2. Read the current page structure

```
mcp__Claude_in_Chrome__get_page_text → all visible text on the current page
mcp__Claude_in_Chrome__read_page → DOM structure
```

From these, identify:
- Which step we are on
- Which fields exist on this page
- Which are required, which are optional

### 3. Fill fields one by one

For each field:

```
mcp__Claude_in_Chrome__form_input → focus the field
              ↓
       Determine field type:
              ↓
   ┌───────────┴───────────┐
   │                       │
Non-sensitive           Sensitive
(e.g., trip purpose,    (passport #, DoB, credit
 inviter address)        card, payment amount)
   │                       │
Fill and continue       Pause, output:
                        "Next field is {field name},
                         expected value: {value}.
                         Please **type it in yourself**
                         and press Tab. Tell me to continue."
```

### Sensitive-field list (must pause for manual confirmation)

- Passport number, place of issue, issue date, expiration date
- Date of birth, place of birth
- ID number / residence-card number
- Any credit / debit card / bank account number
- Phone number, full residential address
- Inviter / overseas-contact's full ID number
- "Have you ever been refused / overstayed" declarations — selectable but consequential; let the user choose
- Character declaration items — let the user check them

---

## Verification strategy

After each field is filled, verify immediately:

```
mcp__Claude_in_Chrome__get_page_text → re-read the field's current value
                ↓
        Compare to expected value
                ↓
    On mismatch, alert the user and request a fix
```

Don't "fill blindly" — fill one, verify one.

---

## Per-section page-wide read

When a section completes:

```
mcp__Claude_in_Chrome__read_page → full page content
```

Output a "filled-fields summary table" (same as Mode A's final-review table). Wait for user confirmation before clicking Next.

---

## Payment

At the payment step, **switch to pure-guidance mode**:

```
You're entering the payment page. I will stop all automated actions.

Please:
1. Type your payment details yourself (card number, CVV, expiry)
2. Click Pay yourself
3. After payment succeeds, tell me, and we'll continue to the final
   confirmation page

I won't read or fill in any payment information.
```

---

## Final submission

At the final review page, **do not** click Submit automatically.

Run the Mode A "pre-submission verification" flow (see `stage-6a-submit-manual.md`):

1. Use `read_page` to read the full review page
2. Cross-check field by field against the applicant's source materials
3. Output the comparison table
4. Once everything is ✅, tell the user: "**You** click Submit. I won't click it for you."

---

## Error recovery

| Situation | Handling |
|---|---|
| Page DOM changed after navigation | `read_page` again, re-identify the new page |
| Auto-fill blocked by anti-bot | Switch to Mode A; the user fills manually |
| MCP tool errors | Screenshot current state, analyse cause; do not retry blindly to avoid duplicate input |
| Session timeout | User logs in again; resume from the last unsaved step |

---

## Safety rails — summary

**The Skill never**:
- Types the user's passport number, date of birth, card numbers, or passwords
- Checks "have you been refused / overstayed / convicted" type character-declaration boxes
- Auto-clicks Submit / Pay / Confirm

**The Skill always**:
- Pauses at sensitive fields
- Runs end-to-end consistency check before final submission
- Surfaces verification details to the user rather than silently proceeding
