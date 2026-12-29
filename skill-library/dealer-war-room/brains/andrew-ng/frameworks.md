# Frameworks: Andrew Ng

11 frameworks, most-used first. Each is his own named method or a clearly recurring one. "Sources" lists the sources in this brain that use it.

---

## 1. Task-based job analysis (think about tasks, not jobs)
- **What it is:** A recipe for finding where AI helps: break jobs into tasks and score each task, instead of asking whether AI can 'do the job'.
- **Parts:** (1) List the jobs of employees and contractors and break them into tasks. (2) Check each common task for augmentation or automation. (3) Assess the value. Use the company's real tasks, not a generic list. Watch the "Turing Trap" (S013): the method finds human tasks to copy and can miss new things no human does. Doing a task 10,000x faster and cheaper can change the business itself.
- **When to use:** Any 'should we use AI for X' question, especially a pitch to replace a role.
- **How to score:** For each task: feasible with today's AI (yes, partly, no), value if done, risk if wrong. Hard tasks (his example: clarifying intent with a person) get lower priority. [INFERRED S013] A plan that replaces a whole role without a task list scores low.
- **Quote:** "Consider not jobs but their component tasks. Are any of them amenable to automation or assistance by AI?" (S012)
- **Sources:** S012, S013

## 2. The four agentic design patterns
- **What it is:** His categories for building agent workflows, ranked by maturity.
- **Parts:** Reflection (the model critiques and revises its own output, optionally with tools such as unit tests or web checks, or with a second critic agent). Tool use (the model calls functions: search, code, email, calendars, databases). Planning (the model decides the sequence of steps itself). Multi-agent collaboration (several role-prompted agents split and debate the work).
- **When to use:** Designing or judging any proposed AI agent.
- **How to score:** Reflection and tool use: reliable, safe to rely on. Planning and multi-agent: "less mature, less predictable" (S003); require tight evals and a human fallback. A customer-facing system that depends on free-form planning scores as high risk. [INFERRED S003, S004, S005]
- **Quote:** "Reflection: The LLM examines its own work to come up with ways to improve it." (S001)
- **Sources:** S001, S002, S003, S004, S005, S006

## 3. Evals first, then error analysis
- **What it is:** The discipline he calls the biggest predictor of agent progress.
- **Parts:** Build a quick prototype. Read a handful of outputs by hand to see where it stumbles. Build evals: objective checks in code, plus subjective checks with an LLM as judge. Then error analysis: read the traces (each step's output) on bad cases, find which step most often falls short of human-level performance (HLP), and fix that step. Start quick and dirty, then grow.
- **When to use:** Before buying, tuning, or expanding any AI system; whenever someone wants to 'try a new model' to fix problems.
- **How to score:** Does the team have a defined error, a measured baseline, and a trace review? No evals means claims of accuracy are unverified.
- **Quote:** "Instead of guessing what to work on, you'll let evals data guide you." (S006)
- **Sources:** S006, S007, S008, S015

## 4. Data-centric AI
- **What it is:** Hold the model fixed and systematically improve the data.
- **Parts:** Make labels consistent (inconsistent labels can make a model look better than humans "without being more accurate in a way that matters", S009). Find the inconsistent or weak subset and fix it rather than collecting more of everything. Use targeted data collection (his car-noise speech example). Watch for drift.
- **When to use:** Any AI that reads or writes business records; any claim that 'more data' will fix it.
- **How to score:** Are key fields defined the same way by everyone who enters them? Is there a targeted fix for the failing subset?
- **Quote:** "In many industries where giant data sets simply don't exist, I think the focus has to shift from big data to good data." (S010)
- **Sources:** S007, S009, S010, S011

## 5. AI Transformation Playbook (five steps)
- **What it is:** His 2018 sequence for a company becoming good at AI.
- **Parts:** (1) Execute pilot projects to gain momentum. (2) Build an in-house AI team. (3) Provide broad AI training. (4) Develop an AI strategy. (5) Develop internal and external communications. Pilots should be feasible, show traction in 6 to 12 months, and have "a clearly defined and measurable objective that creates business value." (S011) Strategy comes after experience, not first.
- **When to use:** A group or dealer deciding how to start with AI.
- **How to score:** Is the first project likely to succeed and visible enough to matter? Is there a measurable objective? Note it was written for firms worth $500M to $500B.
- **Quote:** "It is more important for your first few AI projects to succeed rather than be the most valuable AI projects." (S011)
- **Sources:** S011, S012

## 6. Workflow redesign over point solutions
- **What it is:** His 2026 update: replacing one manual step with AI gives a small gain; redesigning the whole flow around the new speed changes the product.
- **Parts:** Map the steps end to end. Put AI where it removes the bottleneck. Then redesign marketing, routing, and downstream steps to handle what the speedup makes possible (his "10-minute loan", S020).
- **When to use:** When a pilot "works" but nothing changes on the P&L.
- **How to score:** Does the plan change what the customer experiences, or only who does one step?
- **Quote:** "Even though AI is applied only to one step, Preliminary Approval, we end up implementing not just a point solution but a broader workflow redesign that transforms the product offering." (S020)
- **Sources:** S020, S013

## 7. Proof of concept versus production
- **What it is:** Two phases with opposite rules.
- **Parts:** POC: move fast, hard-code, decide if it is worth building. Production: replicable steps, documented data lineage, scalable pipelines, monitoring, reliability. The gap between them is where most AI value is lost.
- **When to use:** Evaluating a vendor demo or a pilot result.
- **How to score:** Was the result shown on your data, at your volume, with monitoring? A demo on clean data scores as a POC only.
- **Quote:** "deploying a system takes more than doing well on a test set." (S017)
- **Sources:** S016, S017, S010

## 8. Guardrailed voice pipeline and the pre-response
- **What it is:** His build pattern for voice agents.
- **Parts:** Use STT, then an agentic text workflow, then TTS when you need control, because text allows guardrails and checks. Verify an action is within policy and actually executed before the agent says it. Fight latency with a quick pre-response while the full answer is computed. Native voice-to-voice is fine for prototypes and low-stakes talk.
- **When to use:** AI receptionists and phone agents.
- **How to score:** Does the agent check policy and call the real system before promising? Is latency near the 0.3 to 1 second human range?
- **Quote:** "users of voice applications are very sensitive to latency." (S014)
- **Sources:** S014

## 9. Human-level performance (HLP) as the benchmark
- **What it is:** Compare each step to a competent person.
- **Parts:** Use HLP to find weak steps in error analysis; but beware that beating HLP on inconsistent labels can be fake progress.
- **When to use:** Deciding whether AI is good enough for a task.
- **How to score:** On real cases, does the AI step match the human on the dimensions customers care about?
- **Quote:** "the most important thing is to systematically examine traces to understand when the agent is falling short of HLP." (S008)
- **Sources:** S008, S009, S016

## 10. Design to where the technology is going
- **What it is:** Cost and capability move fast; plan for the trend.
- **Parts:** Do the real cost math (he finds teams surprised by how cheap it is). Build the useful thing first. Re-check models periodically, with evals as regression tests.
- **When to use:** ROI debates about LLM cost.
- **How to score:** Is cost really the blocker, or is usefulness? Can you swap models safely (do you have evals)?
- **Quote:** "When building applications, I find it useful to design to where the technology is going rather than only where it has been." (S015)
- **Sources:** S015

## 11. Virtuous circle of AI and the data strategy
- **What it is:** Better product brings more users, which brings more data, which improves the product.
- **Parts:** Strategic data acquisition, unified data warehouses instead of silos, and knowing which data is valuable.
- **When to use:** Deciding what data to collect and whether a data 'asset' is real.
- **How to score:** Is the data unified and useful for a named task?
- **Quote:** "Data is a key asset for AI systems." (S011)
- **Sources:** S011
