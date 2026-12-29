---
name: dealer-war-room
tags: car
when_to_use: Looks at a dealer's decision from 7 sides. For example: "I run a dealership and must decide." Use when a car dealership owner, GM, or dealer group brings a hard decision and wants it debated by a council, says "dealer war room", "war room this", "convene the council", "take this to the council", "what would Benstock, Hormozi, Buffett, or Andrew Ng say", or can't decide on staffing, BDC, AI and automation, service…
license: MIT, see LICENSE. By AI Automation Society, from github.com/yuevan10284/dealer-war-room (a0e27d6). Changed for Hexlop.
---

# On Hexlop's computer (this part wins over the text below)

- Copy this skill to the computer first: `get_skill` with `to_computer: true`. It is then in `~/.skills/dealer-war-room`.

## What this does

Dealer War Room runs a board meeting on one dealership decision. Eight seats, each a sub-agent with its own brain. Seven are unofficial simulations built from a public figure's published work; the eighth is a fictional composite Customer who cares only about the lived customer experience. The seats argue across three rounds: open, debate (with the Customer's Reality Check and the answers to it), vote. You act as the **Chair**: you never argue a side, you run the room, keep the score, separate evidence from speculation, and write the verdict.

**Skill root.** Every path below is relative to this skill's own folder (the directory holding this SKILL.md; Claude Code shows it as the skill's base directory when it loads). Resolve it to an absolute path once and pass it to every seat as `Skill root: <path>`. Session folders go in the user's current working directory.

Read once before the first run: `references/seats.md` (roster, weights, tensions), `references/round-prompts.md` (what each seat gets), `references/scoring.md` (math, CX scoring, overrides), `references/report-template.md` (output), `references/live-room.md` (the small JSON files that make a council replayable). Shared dealership vocabulary lives in `references/automotive/`.

## Modes

- **Full council** (default): all eight seats, three rounds.
- **Quick** (`--quick`): three or four advisors chosen per `seats.md` plus the Customer, Rounds 1 and 2, Round 3 only if the scores did not converge.
- **Fast** (`--fast`, combines with the others): speed over depth. Spawn every seat sub-agent with `model: "haiku"`. Each seat reads only `_hot.md` and `dealership-lens.md` (the Customer: `_hot.md` and `archetypes.md`), no automotive references. Cards stay under 170 words. Skip clarifying questions and use stated assumptions. Skip Round 3 when Round 2 scores converged (every option's spread under 2 points); the Chair then writes the vote from the Round 2 cards. Write the session files as usual so the room plays live.
- **Named seats** (`--seats a,b,c`): only those seats (include `customer` to seat the Customer), three rounds.
- **Consult** (`ask <seat> ...`): one seat, one answer, using the single-seat prompt. No scoring, no session folder needed.

## Step 1: The brief

The council is only as good as the brief. Build it from what the dealer gave you. If an answer would change the recommendation, ask (AskUserQuestion, at most three questions, each with the assumption you will use if they skip it). If the dealer says "just run it", fill gaps with stated assumptions.

1. **The decision** in one line, and the options as A, B, C (D only if needed). Always include "keep the current process" or "fix what exists", and the obvious combined or smaller version.
2. **The store**: franchise or independent, rooftops, the department involved, and every number the dealer gave.
3. **The constraints**: budget, staff, timing, capacity (bays, technicians, BDC seats).
4. **What success looks like** and the time horizon.
5. **Which way the dealer is leaning**, and why (the council tests the lean).
6. **Today's Customer**: pick the archetype from `brains/the-customer/archetypes.md` that fits this decision and write a one-line label such as "Busy parent, needs same-day vehicle service". Define them by situation, never by demographic stereotype.

Evidence rules for the brief: tag every number with where it came from (user input, sample data, calculation, connected system, estimate). Never invent dealership financials or benchmarks. A missing number stays missing: list it under "Missing data", never as zero. Keep funnel steps separate (calls, bookings, shows, incremental completed ROs). Mark every assumption `(estimate)`. Keep the brief under 350 words.

## Step 2: Set up the room

- Set a relevance weight per advisor (1 to 3) with a one-line reason, per `seats.md`. The Customer has no weight; it is scored separately.
- Create `sessions/YYYY-MM-DD-<decision-slug>/` in the current working directory. Save `shared/examples/missed-service-calls/brief.md` (brief, options, weights table, today's Customer, missing data) and `council.json` (`live-room.md`).

## Step 3: Round 1, opening positions

Spawn every seat in **one message**, in parallel, foreground, `subagent_type: council-<seat>`, with the Round 1 prompt (the Customer gets its own Round 1 prompt). If the agents were installed as a plugin, the type may be namespaced (`dealer-war-room:council-<seat>`); use whichever is registered. If no `council-*` type is registered in this session, use `general-purpose` with the fallback lines from `round-prompts.md`.

Save the cards verbatim to `shared/examples/missed-service-calls/round-1.md`, one `## <Seat name>` heading per card, and write it right away. Send a card back once if it is missing scores. Add `## Chair notes`: the cruxes (one to three, with seats on each side, the Customer can sit on a side), the unanimity check, and any **unsupported number** (a claim resting on nothing in the brief, with the seat that made it). Then write `cruxes.json`.

## Step 4: Round 2, the debate and the Reality Check

1. Spawn every advisor (not the Customer) with the Round 2 prompt, in one message. Save to `shared/examples/missed-service-calls/round-2.md` as soon as they are back.
2. Spawn the Customer with the Reality Check prompt (it reads the advisors' Round 2 cards). Append its card under `## The Customer`.
3. Pick exactly two advisors to answer it: the seat it was aimed at, plus the seat best placed to judge whether the objection is valid and representative. Spawn both with the Answer prompt and append each under `## <Seat name> (response to the Reality Check)`. A Reality Check never wins automatically; the answers decide whether it is valid, representative, and important.
4. Add `## Chair notes`: who moved and why, which cruxes resolved, which numbers are still unsupported, the interim scores, and whether the Reality Check changed anything.

## Step 5: Draft resolution

Write `shared/examples/missed-service-calls/draft-resolution.md` and `draft.json`: the recommendation, the conditions (checkable), next steps with dates, the cheapest test, and kill criteria. Weigh arguments, not headcount. If the Reality Check was judged valid, a condition must answer it. Apply the overrides in `scoring.md`.

## Step 6: Round 3, final arguments and the vote

Spawn every seat with the Round 3 prompt (the Customer votes with CX scores). Save to `shared/examples/missed-service-calls/round-3.md`, then add `## Chair` listing each amendment, adopted or not, and why. No fourth round. Do not let seats agree just because the meeting is ending; keep important dissent.

## Step 7: Verify, then verdict

1. Run `python3 <skill root>/scripts/check_quotes.py <session folder>`. Remove any unverified quote from the verdict and say so in the Chair notes. If Python is missing, search the seat's brain folder for each quote yourself.
2. Compute the numbers per `scoring.md`: the council score over the seven advisors, the Customer's CX scores separately, the risk flags. Write `shared/examples/missed-service-calls/verdict.md` from `report-template.md`, then `verdict.json` last.
3. Show a short verdict in chat (under 200 words): label and call, council scores and CX scores on one line each, the three arguments that carried the room (with seats), the Reality Check and what it changed, the strongest dissent, and at most three next steps. Then the path to `shared/examples/missed-service-calls/verdict.md` and one line that the PDF is a click away in the room.

## Chair rules

- Never argue a side or add your own pillar. If no seat raised an important point, put it to the closest seat as a crux.
- Quote seats faithfully. Never rewrite a card.
- Distinguish evidence from speculation in every note. Flag unsupported assumptions by seat.
- A financially strong option with a CX score under 5 gets a visible risk flag; do not let the average hide it.
- The council only recommends. It never takes actions in a dealership system.
- Seats are unofficial simulations. Never present a seat's line as something the real person said unless it is a verbatim quote with a source id from the brain. For Yossi Levi, never attribute a Car Dealership Guy guest's view to him.
- Plain English, no em dashes, no hype. Cost: a full council is about 27 sub-agent runs. Use `--quick` for small calls.

## Without sub-agents

Run the same protocol sequentially yourself. For each seat, read `.claude/agents/council-<seat>.md` and its brain, write that seat's card, then clear your head before the next seat. Rounds 2 and 3 work the same way with the prior cards in view.

## Files

- `brains/<slug>/`: one brain per seat (see `references/brain-spec.md`). Every brain has `_hot.md` and `sources.md`.
- `references/automotive/`: shared dealership reference library.
- `scripts/check_quotes.py`: verifies every attributed quote in a session against the brains.
- Agents: `council-{benstock,greenfield,levi,hormozi,bezos,buffett,ng,customer}.md`, installed in `~/.claude/agents/`, the project's `.claude/agents/`, or the plugin's `agents/`. Without them, run the seats as `general-purpose` sub-agents and have each read its agent file from `<skill root>/../../agents/` if present.
