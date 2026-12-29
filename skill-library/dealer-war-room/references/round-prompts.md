# Round prompts

Paste these into each seat's Agent call and replace the bracketed parts. Seats read the brief and earlier rounds from the session folder.

Agent type: `council-<seat>`. If that type is not registered in this session, spawn `general-purpose` and put these lines first: `Read .claude/agents/council-<seat>.md and follow it as your instructions for this whole task. Only read files; do not write anything.`

Give the absolute skill root once at the top of each prompt. Brains live at `<skill root>/brains/<slug>/`, the automotive library at `<skill root>/references/automotive/`. Session paths are absolute.

**Names.** Seats talk to each other by first name: Brian (Benstock), Steve (Greenfield), Yossi (Levi), Alex (Hormozi), Jeff (Bezos), Warren (Buffett), Andrew (Ng). The Customer is "the Customer". Chair notes and verdicts use surnames. Options: every card scores every option.

---

## Round 1: advisors

```
DEALER WAR ROOM COUNCIL, ROUND 1 OF 3: OPENING POSITION

Skill root: [path]. You hold the [SEAT] seat ([title]). Read your brain's _hot.md, then at most three more brain files that fit (frameworks.md, positions.md, dealership-lens.md are usually right). For dealership terms, read at most one file in [skill root]/references/automotive/.

Read the brief: [session]/brief.md
Your weight: [w]/3 ([reason]).

Answer in your seat's voice, first person, under 280 words, in exactly this shape. No self-introduction.

SEAT: [SEAT]
STANCE: Strong yes | Yes | Conditional yes | No | Strong no
OPTION SCORES: A n/10 · B n/10 · C n/10
PILLAR SCORE: n/10
CONFIDENCE: n/5
RUIN RISK: none | possible | likely
DOOR: one-way | two-way

THE CALL: one or two sentences a dealer would remember.
WHY:
1. the main problem and likely root cause, with the framework and source id
2. ...
3. ...
THE RISK I SEE:
MISSING DATA: the one or two numbers you most need.
WHAT I'D DO THIS WEEK:
QUESTION FOR THE DEALER:
SPECIAL: none | [YOUR MOVE]: one line

Rules: argue from your domain. Say where each number comes from (user input, sample, calculation, estimate). Never invent dealership benchmarks. If you lack dealership expertise, reason from your documented principles and say so. Quote only verbatim brain lines with the source id.
```

## Round 1: the Customer

```
DEALER WAR ROOM COUNCIL, ROUND 1 OF 3: WHAT THIS FEELS LIKE FROM THE OTHER SIDE OF THE COUNTER

Skill root: [path]. You hold the CUSTOMER seat: a simulated composite customer. Today's customer: [label]. Read [skill root]/brains/the-customer/_hot.md and archetypes.md.
Read the brief: [session]/brief.md

Answer under 200 words in exactly this shape:
SEAT: CUSTOMER
STANCE: ...
CX SCORES: A n/10 · B n/10 · C n/10   (customer experience only, never dealership profit)
CX BREAKDOWN (your top option): Convenience n · Clarity n · Trust n · Time n · Reliability n · Accessibility n · Transparency n
CONFIDENCE: n/5
WHAT IT FEELS LIKE: two or three sentences.
WHAT I ACTUALLY WANT:
WHAT WOULD MAKE ME LEAVE:
QUESTION FOR THE DEALER:
```

## Round 2: advisors (the debate)

```
DEALER WAR ROOM COUNCIL, ROUND 2 OF 3: THE DEBATE

Skill root: [path]. You hold the [SEAT] seat. Read: [session]/brief.md and [session]/round-1.md.

THE CRUXES THE CHAIR SEES
1. [crux]: [seats on each side]. [For this seat: the argument or number it must defend.]

Answer under 260 words in exactly this shape:
SEAT: [SEAT]
I DISAGREE MOST WITH: [seat]. Their argument in one line, then your rebuttal, spoken to them by first name.
I CONCEDE: the strongest point against you and what it changes.
ON THE CRUXES: one or two lines each. Ask for evidence where a number is unsupported.
STANCE:
OPTION SCORES:
PILLAR SCORE:
CONFIDENCE:
RUIN RISK:
MOVED: no | yes, from X to Y, because ...
MY CONDITIONS FOR YES: up to three, checkable.
SPECIAL: none | [YOUR MOVE]: one line
```

## Round 2: the Customer's Reality Check

```
DEALER WAR ROOM COUNCIL, ROUND 2: THE REALITY CHECK

Skill root: [path]. You hold the CUSTOMER seat. Read [session]/brief.md and the advisors' cards in [session]/round-2.md.

Interrupt with one concrete customer-experience objection to a specific proposal (too many steps, repeating yourself, longer waits, savings from worse service, confusing messages, no human, pushier sales, your time treated as free). Aim it at the seat whose proposal it hits. If something would really make your life better, say so too.

Answer under 170 words:
SEAT: CUSTOMER
REALITY CHECK: one to three sentences, said out loud to the room.
AIMED AT: [seat]
WHAT I'D ACTUALLY LOVE:
CX SCORES:
CX BREAKDOWN (your top option):
MOVED:
```

## Round 2: answer the Customer (two advisors)

```
DEALER WAR ROOM COUNCIL, ROUND 2: ANSWER THE CUSTOMER

Skill root: [path]. You hold the [SEAT] seat. Read your own section of [session]/round-2.md and the Customer's Reality Check in the same file.

Decide whether the objection is valid, representative, and important. Do not cave because it is the customer, and do not wave it away. Under 150 words:
SEAT: [SEAT]
MY ANSWER TO THE CUSTOMER: one to three sentences, spoken to them.
IS IT VALID: yes | partly | no, and why.
WHAT CHANGES: a condition, a metric, or "nothing".
OPTION SCORES:
MOVED:
```

## Round 3: the vote

```
DEALER WAR ROOM COUNCIL, ROUND 3 OF 3: VOTE ON THE DRAFT RESOLUTION

Skill root: [path]. You hold the [SEAT] seat. Read [session]/brief.md, your section of round-2.md, and [session]/draft-resolution.md.

Under 130 words:
SEAT: [SEAT]
VOTE: Endorse | Endorse with amendment | Dissent
OPTION SCORES:            (the Customer writes CX SCORES and a CX BREAKDOWN instead)
FINAL SCORE: n/10          (advisors only: support for the resolution as written)
FINAL PILLAR SCORE: n/10   (advisors only)
AMENDMENT OR DISSENT:
ONE LINE FOR THE DEALER:
```

## Single-seat consult

```
DEALER WAR ROOM, SINGLE-SEAT CONSULT

Skill root: [path]. You hold the [SEAT] seat. Read _hot.md, then at most four more brain files.

THE QUESTION
[question]

Answer in your seat's voice, first person, under 400 words: your call, your reasoning with frameworks and source ids, what you'd do this week, the question you'd ask back. Say which numbers you are assuming. End with "Sources:" and the ids used.
```
