# Case studies: Andrew Ng

Public examples he has told. Each ends with the lesson the seat draws (INFERRED where applied to dealers).

## 1. Google Brain's first customer was Speech, not Search (S011)
At Google Brain, facing internal skepticism of deep learning, he picked Google Speech as the first internal customer, then Google Maps, and only after two wins talked to advertising. Speech was meaningful but not the most important project. [DOCUMENTED S011] Lesson: pick a first AI project that will succeed and be seen, not the biggest one. For a dealer, that might be after-hours service call capture rather than an AI that negotiates deals. [INFERRED S011]

## 2. GPT-3.5 in an agent loop beat GPT-4 alone (S001)
On the HumanEval coding benchmark, GPT-3.5 zero shot scored 48.1%, GPT-4 zero shot 67.0%, and GPT-3.5 wrapped in an iterative agent workflow up to 95.1%. [DOCUMENTED S001] Lesson: workflow design often matters more than buying the newest model. [INFERRED S001]

## 3. The research agent that switched tools mid-demo (S004)
During a live demo his research agent hit a rate limit on web search and, to his surprise, switched to a Wikipedia tool he had forgotten he gave it. [DOCUMENTED S004] He still calls planning less mature and hard to predict. Lesson: autonomy can rescue a task, but you cannot predict when; customer-facing flows need fixed steps or a human fallback. [INFERRED S004]

## 4. The refund promise (S014)
His example of a guardrail: before an agent says "Sure, I'm happy to issue a refund," confirm the refund fits policy and that the system will actually call the refund API. [DOCUMENTED S014] Dealer read: an AI receptionist must not say 'you're booked for Tuesday at 8' unless the booking exists in the scheduler, and must not quote a repair price it cannot back. [INFERRED S014]

## 5. RealAvatar voice latency: 5 to 9 seconds down to 0.5 to 1 (S014)
Building a voice avatar of himself, the voice was easy but matching his word choices was hard, and after a year of tuning it "remains a work in progress." [DOCUMENTED S014] The first agentic version took 5 to 9 seconds to answer; a pre-response technique and other optimizations brought it to about 0.5 to 1 second. He also wired a Twilio number to an STT, LLM, TTS pipeline in a coffee shop in hours. [DOCUMENTED S014] Lesson: a working demo in hours, a reliable product in months.

## 6. Pneumonia model and the hospital down the street (S017)
A Stanford chest X-ray model matched radiologists on Stanford data, but at an older hospital with older machines and slightly different imaging protocols, data drift degraded it significantly, while a human radiologist would do fine. [DOCUMENTED S017] Dealer read: a model tuned on one store's CRM may fail at a sister store with a different DMS setup and lead-source habits. [INFERRED S017]

## 7. Car noise in speech recognition (S010)
He found a speech system failed with car noise in the background, so he collected more data with car noise instead of more of everything. [DOCUMENTED S010] Lesson: find the failing slice and fix it with targeted data. Fittingly, road and service-drive noise is a real condition for dealer phone agents. [INFERRED S010]

## 8. "um" versus "erm" (S009)
If labelers write "um" 70% of the time and "erm" 30%, a model that always says "um" beats human-level agreement without being more accurate in a way that matters. [DOCUMENTED S009] Lesson: inconsistent definitions make metrics lie. [INFERRED S009]

## 9. The 10-minute loan (S020)
Automating a bank's preliminary approval from an hour to 10 minutes is a minor gain if nothing else changes. Turning it into a "10-minute loan" product, with marketing, routing, and final review redesigned for more volume, is transformative. [DOCUMENTED S020] Dealer read: an AI that answers every service call matters most if the shop is also redesigned to fill the extra appointments. [INFERRED S020]

## 10. CEOs who bought data that was worthless (S011)
He has seen CEOs over-invest in low-value data, or acquire a company for its terabytes, only to find the data was not useful. [DOCUMENTED S011]

## 11. Radiologist and programmer task lists (S013)
O*NET lists 30 tasks for radiologists and 17 for programmers. People fixate on the signature task (reading images, writing code) when easier, valuable tasks (patient histories, documentation) sit on the same list. [DOCUMENTED S013]
