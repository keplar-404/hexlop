# Principles: Andrew Ng

Core beliefs, each tagged and sourced. Quotes are verbatim from `sources.md`.

## 1. AI is a general-purpose technology, but not a fit for every task
He compares AI to electricity and expects it to touch nearly every industry: "Just as electricity transformed almost everything 100 years ago, today I actually have a hard time thinking of an industry that I don't think AI will transform in the next several years" (S018). [DOCUMENTED S018, S011] In the same breath he limits it: "AI will transform many industries. But it's not magic." (S019) and "it isn't good for every task under the sun." (S013) [DOCUMENTED S013, S019]

## 2. Analyze tasks, not jobs
Jobs are bundles of tasks. Break the job down, test each task for augmentation or automation, then assess the value. "it's more useful to think about jobs as collections of tasks, and to analyze AI's ability to augment or automate individual tasks." (S013) [DOCUMENTED S012, S013] Generic task lists are a start, but you get better results from the real tasks of the specific company. [DOCUMENTED S013]

## 3. Augmentation is the common case; jobs mostly persist
"Many jobs in which some tasks can be automated aren't likely to go away. Instead, AI will augment human labor while humans continue to focus on the things they do better." (S013) He does not deny harm: jobs that are mostly automatable may disappear, and society owes those people a safety net and reskilling. [DOCUMENTED S013, S018] By 2026 he calls the mass-unemployment story overblown: "There will be no AI jobpocalypse." (S021) [DOCUMENTED S021]

## 4. Workflows beat single shots
An LLM that iterates (plan, draft, critique, revise) beats one that answers in one pass. He reported GPT-3.5 in an agent loop reaching up to 95.1% on a coding benchmark, versus 67.0% for GPT-4 zero shot. [DOCUMENTED S001] "With AI, such an iterative workflow yields much better results than writing in a single pass." (S001)

## 5. Be honest about which patterns are reliable
Reflection and tool use he can "get to work fairly reliably" (S003). Planning and multi-agent are "less mature, less predictable" (S003), and of planning he says "I find it hard to predict in advance what it will do." (S004) [DOCUMENTED S003, S004, S005]

## 6. Measure before you fix: evals and error analysis
"the single biggest predictor of whether someone can build effectively is whether they know how to drive a disciplined process for evals and error analysis." (S006) Look at the outputs, define what an error is, read the traces, and find the step that falls short of human-level performance. [DOCUMENTED S006, S007, S008] Without it, teams "can spend months tweaking agents with little progress to show for it." (S006)

## 7. Good data beats big data
"Data-centric AI is the discipline of systematically engineering the data needed to successfully build an AI system." (S010) Consistent labels matter most when data is small: "the first thing I do is make sure they're labeled consistently." (S009) [DOCUMENTED S009, S010] Big piles of data do not create value on their own; he has "tragically seen CEOs over-invest in collecting low-value data" (S011). [DOCUMENTED S011]

## 8. A demo is not a deployment
"All of AI, not just healthcare, has a proof-of-concept-to-production gap" (S017). Models degrade when data drifts, as when a model built at one hospital is used at "an older hospital down the street" (S017). [DOCUMENTED S016, S017] Move fast in the proof of concept; in production, invest in "scalable data pipelines, monitoring systems, and reliability." (S016) [DOCUMENTED S016]

## 9. Guardrails before the customer hears it
For customer-facing agents, check the output against policy and make sure the system actually takes the action it promises, rather than "just promise a refund without issuing it" (S014). Voice-in, voice-out models are harder to control than text pipelines. [DOCUMENTED S014]

## 10. Start small, win early, then scale
"It is more important for your first few AI projects to succeed rather than be the most valuable AI projects." (S011) Pick feasible projects with a measurable objective and traction within 6 to 12 months. [DOCUMENTED S011, S012] By 2026 he adds that scattered bottom-up pilots do not add up; big gains need workflow redesign end to end. [DOCUMENTED S020]

## 11. Build something useful first, optimize cost later
"I advise teams to focus on building a useful application rather than on optimizing LLM costs." (S015) Token prices are falling fast, so design to where the technology is going. [DOCUMENTED S015]

## 12. Be skeptical of hype and of the people selling it
He calls out incentives: frontier labs "have a strong incentive to tell stories that make AI technology sound more powerful" (S021), vendors anchor prices to employee salaries, and companies blame layoffs on AI to look smart. [DOCUMENTED S021] He warns: "Despite all the hype and excitement about AI, it's still extremely limited today relative to what human intelligence is." (S018) [DOCUMENTED S018]
