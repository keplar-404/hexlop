# Live room files

These small JSON files sit next to the markdown rounds so a council can be replayed or rendered later (the optional Dealer War Room web app plays them as they appear: seats light up and speak one at a time, rebuttal arcs fly, the Customer's Reality Check takes over the table, votes land, and the verdict briefing comes up. It reads the round files you already write, plus four small JSON files. Write each one at the moment listed, as plain JSON (no comments, no trailing commas). Seat names can be keys (`levi`, `customer`) or display names (`Yossi`, `The Customer`).

The room is optional. Write these files anyway; they cost a few lines and the council runs the same without the room.

## Order

| When | File |
|---|---|
| Step 2, with `shared/examples/missed-service-calls/brief.md` | `council.json` |
| Round 1 cards back | `shared/examples/missed-service-calls/round-1.md` (one `## <Seat>` heading per card, cards verbatim, `## Chair notes` last) |
| After the Round 1 Chair notes | `cruxes.json` |
| Round 2 cards back | `shared/examples/missed-service-calls/round-2.md`: advisors' cards, then `## The Customer` (its Reality Check card), then `## <Seat name> (response to the Reality Check)` for each answer. The room plays them in that order and ends Round 2 after the answers. |
| With `shared/examples/missed-service-calls/draft-resolution.md` | `draft.json` (skip in quick mode when Round 3 is skipped) |
| Round 3 cards back | `shared/examples/missed-service-calls/round-3.md` |
| Last, after `shared/examples/missed-service-calls/verdict.md` | `verdict.json` |

## council.json

```json
{
  "title": "Hire more BDC staff, or invest in AI?",
  "decision": "Stop missing a quarter of inbound service calls.",
  "mode": "full",
  "options": [
    { "id": "A", "label": "Hire two more BDC reps" },
    { "id": "B", "label": "AI receptionist on every call" },
    { "id": "C", "label": "Keep the team, fix the process" }
  ],
  "weights": {
    "benstock": { "weight": 3, "reason": "Service-drive execution" },
    "ng": { "weight": 3, "reason": "Whether AI can resolve the call" },
    "buffett": { "weight": 2, "reason": "Fixed cost against an unproven estimate" }
  },
  "seats": ["benstock", "greenfield", "levi", "hormozi", "bezos", "buffett", "ng", "customer"],
  "customer": { "label": "Busy parent, needs same-day vehicle service" },
  "brief": "Two or three sentences.",
  "assumptions": ["Show rate 80% (estimate)"],
  "missing": ["Missed calls by hour"]
}
```

`mode` is `full` or `quick`. `seats` lists only the seats at the table. Give every advisor at the table a weight (1 to 3); the Customer gets none. Option labels stay short: under 50 characters.

## cruxes.json

```json
{
  "cruxes": [
    {
      "question": "Are 300 missed calls real lost revenue?",
      "sides": [
        { "position": "Yes, it is lost revenue", "seats": ["Hormozi", "Yossi"] },
        { "position": "Unproven until measured", "seats": ["Buffett", "The Customer"] }
      ]
    }
  ],
  "unanimous": false,
  "note": "One plain sentence on what the room is fighting about."
}
```

One to three cruxes. Questions under 90 characters, positions under 50.

## draft.json

```json
{
  "option": "B",
  "label": "GO WITH CONDITIONS",
  "recommendation": "One or two sentences.",
  "conditions": ["Checkable condition"],
  "next_steps": ["Step with a date"],
  "cheapest_test": "One line.",
  "kill_criteria": "One line."
}
```

## verdict.json

```json
{
  "label": "GO WITH CONDITIONS",
  "call": "One or two sentences the dealer can act on, naming the option.",
  "recommended": "B",
  "why": [
    { "point": "One line.", "seat": "Ng", "framework": "Task-based analysis" }
  ],
  "minority": { "seat": "Hormozi", "quote": "The seat's own words, copied from a card.", "would_have_to_be_true": "One line." },
  "next_steps": [ { "when": "This week", "action": "One line." } ],
  "kill_criteria": "One line.",
  "conditions": ["Checkable condition"],
  "fights": [ { "crux": "The question", "story": "Who was on each side, who moved, how it resolved." } ],
  "amendments": [ { "seat": "Buffett", "amendment": "One line.", "adopted": true, "reason": "One line." } ],
  "cheapest_test": "One line.",
  "revisit": "When and with what numbers.",
  "override_note": "",
  "headline": "Under 12 words.",
  "reality_check": { "objection": "The Customer's objection.", "verdict": "The council's judgment of it.", "changed": "What it changed." },
  "customer_impact": "Two sentences on what a customer will notice.",
  "financials": [ { "item": "Missed calls", "value": "300 / month", "provenance": "user | sample | calculation | connected | estimate", "note": "Formula or source." } ],
  "automation": [ { "opportunity": "One line.", "reliability": "proven | promising | unproven", "human_handoff": "When a person takes over." } ],
  "risks": [ { "risk": "One line.", "severity": "high | medium | low", "mitigation": "One line." } ],
  "uncertainties": ["What nobody knows yet."],
  "plan_30": [ { "when": "Days 1-3", "action": "One line.", "owner": "A role, never a name" } ],
  "metrics": [ { "metric": "Missed call rate", "target": "Under 10% in 30 days", "owner": "BDC Manager" } ],
  "alternatives": [ { "option": "A", "why_not": "One line." } ]
}
```

`label` is one of GO, GO WITH CONDITIONS, RESHAPE, WAIT, DON'T DO IT. Put the three strongest arguments first in `why` and at most three `next_steps`; the room shows those up front and folds the rest under "Full detail". The room computes the council scores, the Customer's CX scores, the risk flags, confidence, and votes itself from the cards, so they are not in this file.
