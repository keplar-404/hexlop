# BDC: business development center

The BDC is the team (in house, outsourced, or increasingly AI-assisted) that answers and makes customer contacts: inbound sales and service calls, internet leads, appointment setting, follow-up, and reactivation. Some stores split it into a sales BDC and a service BDC.

## Inbound call volume

- **Definition:** Calls received by department, hour, and day.
- **Why it matters:** Volume by hour determines staffing. Peaks (Monday morning in service, Saturday in sales) cause most missed calls.
- **How to reason:** Ask for calls by hour against staffed seats by hour. Averages hide the peaks where calls are lost.

## Missed calls and call handling

- **Definition:** Calls that ring out, go to voicemail, are abandoned on hold, or end without the caller's goal met.
- **Evidence (vendor):** In CDK's 2024 survey of more than 2,000 service customers, about four in 10 hit a significant phone problem (hold, menu, transfer, callback, or no answer). Those who got no answer gave the lowest NPS (26.7); those put on hold waited more than eight minutes on average and scored 39.7, against an overall NPS of 59. [S007] In Pied Piper's 2024 mystery-shop calls to service departments, 13% ended with the caller hanging up without an appointment ("mission failure"), up from 11%, and average time to reach an advisor fell from 82 to 57 seconds. [S008]
- **Failure modes:** Counting a call as "answered" when it went to an IVR or voicemail; measuring answer rate but not booking rate.
- **How to reason:** The metric that matters is calls that ended in the customer's goal (an appointment, an answer, a callback that happened).

## Speed to lead

- **Definition:** Time from a lead arriving (form, chat, text, third-party site) to a meaningful response from the store.
- **Why it matters:** Shoppers contact several stores; the first useful reply often shapes who gets the visit.
- **Failure modes:** Instant auto-replies that say nothing; fast first touch with no second touch; measuring time to first email instead of time to a real conversation.
- **Benchmarks:** none sourced here. Vendor claims about minutes-to-response are common but were not verified for this library.

## Contact rate

- **Definition:** Share of leads or customers the store actually reaches (a two-way conversation), not just attempts.
- **How to reason:** Contact rate depends on channel mix (call, text, email), timing, and data quality (wrong numbers, duplicates). Texting consent and do-not-call rules apply to outbound; check with counsel before automating outbound campaigns.

## Appointment set rate and show rate

- **Set rate:** appointments set divided by leads or contacts.
- **Show rate:** appointments that actually arrived divided by appointments set.
- **Why it matters:** A high set rate with a low show rate means the BDC is booking soft appointments. A high show rate with low set rate means it is leaving demand unworked.
- **Failure modes:** BDC pay plans that reward sets, not shows or sales; booking service appointments the shop has no capacity for (see `fixed-ops.md`).
- **Benchmarks:** none sourced here.

## Follow-up

- **Definition:** Planned later contacts after the first touch: unsold showroom visitors, declined service work, post-sale check-ins.
- **Evidence:** J.D. Power's 2025 SSI found 22% of new-vehicle buyers want a follow-up explanation of features a few weeks after delivery, and 53% of those never get one. [S016]
- **How to reason:** Follow-up fails when nobody owns it. Ask who owns each list and how completion is measured.

## Reactivation

- **Definition:** Contacting lapsed customers (no service visit in a set period, old sales leads, expiring leases or loans) to bring them back.
- **Evidence (vendor):** Dealer share of service visits has fallen since 2018, and retention of recent buyers dropped between 2023 and 2025, which makes the lapsed base large. [S017]
- **Failure modes:** Blasting the whole database with the same offer; reactivating customers into a schedule that cannot take them.

## AI in the BDC

- **Evidence (vendor):** About 31% of service customers in CDK's survey preferred booking with an AI voice assistant, varying widely by generation. [S007]
- **How to reason:** AI can answer every call and work every lead at any hour. The test is whether it books into real capacity, writes the result into the DMS or CRM, and hands off to a person quickly when needed. See `technology.md`.
