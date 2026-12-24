# Chat and computer work (started 2026-12-24)

Each box is ticked only after the step is really done. Notes under a step say what was found.

## 0. Understand first
- [x] Read the code behind every item, why it is built that way, and its known issues
- [x] Read the skills and docs that apply (browser-use, eve, Cua driver, Beautiful UI)
- [x] Write the plan for each item below

## 1. Streaming text (image 1)
- [x] Words come out of a blur, with a thin caret
- [x] Sources show as small chips inside the text
- [x] Action row and "N sources" look like the reference
  - Copy, Try again, Read aloud. Thumbs up/down and follow-ups left out: nothing stores or produces them yet. Site letters instead of site icons, so no site list goes to an icon service.

## 2. Approval card (image 2)
- [x] The title says what is being approved, in plain words
- [x] Every tool shows its icon
- [x] A Composio tool shows the logo of the app it needs, not Composio's
  - Seen with Gmail: its logo and "List labels in Gmail" (denied, nothing ran). Memory asks in every mode, Full too, by design.

## 3. Tool steps (image 3)
- [x] Restyle the rows like the reference; keep how they work today
  - Undone on request (2026-12-24): the earlier rows are back, with only the new icons, app logos and names kept.

## 4. Beautiful UI check
- [x] List which of its components this project already uses, and which others fit
  - Used: Streaming Text, Approval Card, Expired Approval, Agent Ask, Tool Chips, Selection Actions, Credential Setup, Automation Sentence.
  - Could fit later: Task Plan, Diff Table, Records Table, Agent Screen, Insight Cards, Recommendation Card.

## 5. Approved list in the chat (images 4 and 5)
- [x] Remove the "Approved" lines under the steps
  - The answered usage-limit prompt no longer leaves a line either.

## 6. Browser and computer harness
- [x] The instructions tell the agent which harness to use, firmly
- [x] The same rule is enforced in code
  - `apps/ai-agent/agent/lib/harness.ts`, with a test. The rule also goes out with every message.
- [x] The name "browser-use" never shows to the user

## 7. Contact us (image 6)
- [x] Remove it from the sidebar

## 8. Live view of the agent's work
- [x] Find out why the work and the mouse cursor are not visible
  - Apps opened behind the browser, clicks were too fast, page clicks had no pointer. On this account the computer also predates the Hexlop rename and lacked `hexlop-agent`, so every step failed.
- [x] Fix it
  - Windows come to the front and the cursor glides. Old computers get the script at start, files and logins kept.

## 9. Prove it
- [x] check, max-lines, typecheck and test all pass
  - 42 backend database tests skipped: `TEST_DATABASE_URL` is not set.
- [x] Tested in the browser, with screenshots
- [x] Tested on the backend / the computer, with output
  - Real tools run on a new and an old computer image, then in the app: 7 x 9 = 63 by clicks, new tab, page read.
- [x] PROJECT.md, feature docs and settled-findings.md updated
