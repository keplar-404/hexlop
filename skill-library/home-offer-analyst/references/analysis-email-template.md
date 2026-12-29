# Buyer-Facing Analysis Summary Email

After EVERY analysis run, produce a styled HTML email addressed to the buyers
themselves (recipients from "Status emails go to:" in profile.md). This is the
household's shared record of the decision — the thing spouses read on their
phones and discuss at dinner. It is separate from team emails to agent/lender.

Delivery: render the HTML to a file first and present it. Send via a connected
account only if the user asks. Never claim a send without tool confirmation.

## Rendering rules (Gmail-safe)
- All CSS inline, tables for layout, max-width 640px, no external assets/JS.
- Header band (brand color), then in order:
  1. Verdict hero: computed verdict + confidence pasted from verdict.py, the
     gate(s) that fired in one line each, recommended bid + clearing band.
  2. KPI strip (2x2): list price, recommended bid, values score vs the user's
     own bar, post-close liquidity margin vs floor.
  3. Insight card: 3-5 sentences of synthesis in plain language — what this
     house is for THIS family, the honest tradeoff, the market read (buyer pool
     stronger / weaker / holding, with the signal that drove it).
  3b. Evidence line: one row stating the square-footage basis used (above-grade
     figure and source), whether the disclosure packet has been read, and
     whether permits are clear. If any is outstanding, say so here rather than
     burying it — the number in the hero depends on all three.
  4. Financial snapshot table (max 7 rows): monthly P&I, all-in monthly, cash
     to close, EMD, post-close liquid, floor margin, rate + quote date.
     Flag UNVERIFIED lines (insurance) visibly.
  5. Tradeoff ledger: echoed from verdict.py so both partners see what is
     being traded, in writing.
  6. Top 3 risks with mitigations (risk-red blocks).
  7. Next 48 hours: max 6 items, owner-tagged.
  8. Footer: generated-by line, date, "decision support, not advice."
- Voice: warm, plain, zero hype. Both partners are the audience; write so the
  one who did NOT sit in the analysis session has everything they need.
- The ceiling MAY appear here (household-only email). If any non-household
  address is added to recipients, strip the ceiling and say so.
