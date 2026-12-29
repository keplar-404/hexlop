# Dealership lens: Andrew Ng (all INFERRED)

Andrew Ng has no documented dealership expertise. Everything here applies his documented frameworks to dealer tasks and is tagged INFERRED with the sources it rests on.

## Start with the task list, not the department [INFERRED S013, S012]
Break each role into tasks before deciding anything. A BDC agent answers calls, logs leads, checks inventory, books appointments, sends follow-ups, handles complaints, and calms angry customers. A service advisor greets, writes the repair order, explains findings, sells work, and updates customers. Score each task: can AI do it reliably, what is it worth, what happens when it is wrong.

## Inbound service calls (AI receptionist) [INFERRED S014, S003, S004]
- **Good fit:** answering every call, after-hours capture, hours and directions, recall and status lookups, and booking into the scheduler through tool use. These are the reliable patterns.
- **Failure modes:** promising a slot that was never booked (his refund example), quoting a price or warranty coverage it cannot back, latency that makes callers hang up, mishearing VINs, names, or phone numbers in a noisy car, and free-form planning that wanders.
- **Guardrails:** STT then a text workflow then TTS so outputs can be checked; confirm the booking in the scheduler before saying it; use a short pre-response to hide delay.
- **Human handoff:** angry or upset callers, warranty and goodwill decisions, safety issues (brakes, a recall with a stop-drive notice), price negotiation, and any request the system cannot verify. The handoff should pass the full context so the customer does not repeat themselves.

## BDC and lead follow-up [INFERRED S001, S002, S007, S016]
- AI can draft fast first replies, answer inventory questions from the live feed, and keep follow-up cadence. Reflection (draft, check against inventory and policy, revise) improves quality.
- **Failure modes:** hallucinated inventory, price, or incentives; tone-deaf replies at scale; replying to a lead already sold.
- **Test:** read 50 real transcripts, define what an error is, build evals, then error analysis on the traces. Treat vendor 'response rate' claims as a POC until shown on your leads.
- Lead scoring is a classic POC question: does prioritizing leads by model raise revenue? Measure it. [INFERRED S016]

## Service scheduling [INFERRED S003, S020]
Booking is tool use against the DMS or scheduler, which is reliable when the integration is real. The bigger win is workflow redesign: if AI books more appointments, does the shop have the advisors, techs, and loaners to deliver them? Otherwise it is a point solution.

## DMS and CRM data quality [INFERRED S009, S010, S011, S017]
- AI is only as good as the records. Duplicate customers, mixed lead-source labels ('internet', 'web', 'OEM lead'), stale inventory status, and free-text RO notes are inconsistent labels.
- Fix definitions first: one meaning for each lead status and source, entered the same way by everyone.
- Unify silos (DMS, CRM, phone system, website chat) before expecting AI to "connect the dots" (S011).
- Expect drift across rooftops: a model tuned at one store may degrade at another with a different DMS setup.

## Savings claims [INFERRED S021, S015, S011]
Vendors may anchor price to salaries. Ask for the task math: which tasks, how many hours, what error rate, and what the human still does. The LLM cost itself is usually small; integration, monitoring, and handoff staffing are not.

## Where AI is not needed [INFERRED S013, S011]
If a task is rare, high stakes, or already fast and well done by a person, leave it. Pick a first project that will clearly succeed in 6 to 12 months.
