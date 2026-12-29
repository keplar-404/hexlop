# Dealership technology

## DMS (dealer management system)

- **Definition:** The core system of record: deals, accounting, inventory, parts, service ROs, payroll, and customer records. A few vendors serve most franchised stores.
- **Why it matters:** Almost every other tool must read from or write to the DMS. Access, cost, and data quality all run through it.
- **Concentration risk:** In June 2024 CDK Global, which serves more than 15,000 retail locations in North America, shut down its systems after back-to-back cyberattacks. Many dealers reverted to handwritten deals and paper ROs for days, and experts advised customers to assume personal data may have been exposed. [S013]
- **How to reason:** Ask what happens to sales and service if the DMS is down for a week, and whether the new tool makes that worse or better.

## CRM (customer relationship management)

- **Definition:** Tracks leads, contacts, tasks, and follow-up for sales (and sometimes service).
- **Failure modes:** Duplicate customer records across CRM, DMS, and scheduling; tasks that nobody works; salespeople logging activity to satisfy reports rather than customers.

## Service scheduling

- **Definition:** Online and phone booking tied to shop capacity (techs, skills, bays, loaners).
- **Why it matters:** Booking that is not tied to real capacity just moves the wait into the service drive. Cox reports high performers offer online scheduling and electronic estimate review and approval. (vendor) [S004]

## Voice AI

- **Definition:** Automated agents that answer inbound calls, book appointments, answer status and hours questions, and route to people.
- **Evidence (vendor):** About 31% of service customers preferred booking with an AI voice assistant, with wide variation by generation. [S007] Call problems such as no answer produce the lowest satisfaction. [S007]
- **Failure modes:** No fast path to a human; booking slots that are not real; not writing the call outcome into the DMS or CRM, so the customer repeats everything; poor handling of accents, noise, or complex repairs.
- **How to reason:** Measure resolved calls (booked, answered, or correctly handed off), not answered calls.

## Outbound AI

- **Definition:** Automated calls, texts, or emails for reminders, declined-work follow-up, lead follow-up, and reactivation.
- **Risks:** Consent and do-not-call rules for calls and texts; over-contacting; brand damage from irrelevant messages. Get legal review before launch.

## Workflow automation

- **Definition:** Rules or AI that move work between people and systems: multi-point inspection photos to the customer, approvals back to the tech, parts requests, status texts.
- **Evidence:** J.D. Power found 64% of service customers want photo or video inspection evidence but only 26% (mass market) and 44% (premium) get it. [S005]

## Integration challenges

- **Definition:** Getting a new tool to read and write data reliably with the DMS, CRM, scheduler, phone system, and OEM systems.
- **Common problems:** Integration fees and certification programs; read-only access that prevents writing back results; delayed syncs; mismatched customer IDs; every vendor building its own copy of customer data.
- **How to reason:** Ask for a live demo on the store's own DMS, who pays integration fees, what is written back, and what happens when sync fails.

## Customer data protection: the FTC Safeguards Rule

- **Who is covered:** Most dealers that finance or lease vehicles (leases over 90 days) are "financial institutions" under the rule. Protected data includes credit applications and financing records. [S011]
- **What is required:** a written information security program with a designated qualified individual, a written risk assessment, safeguards including access controls, encryption, and multifactor authentication, continuous monitoring or annual penetration tests plus vulnerability assessments every six months, staff training, service provider oversight, an incident response plan, and at least annual written reports to the board or a senior officer. [S011, S012]
- **Vendors:** dealers must pick providers able to safeguard data, require safeguards by contract, and assess them periodically based on risk. [S011]
- **Breach notice:** notify the FTC as soon as possible and no later than 30 days after discovering unauthorized acquisition of unencrypted information about at least 500 consumers. This took effect in May 2024. [S011, S012]
- **How to reason:** Every new AI or data tool is a new service provider. Ask what customer data it stores, where, encrypted or not, who can access it, and whether the contract meets the rule.

## Pricing and advertising tech

Website pricing tools and ad feeds must show total prices including mandatory fees; the FTC warned 97 dealer groups about this in March 2026. [S014]
