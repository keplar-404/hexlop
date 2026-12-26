import type { EveEvalContext, ToolStub } from "eve/evals";

type Outcome = NonNullable<ToolStub["outcome"]>;

// One message to the agent as the website sends it, on the cheapest model. The tools named in `stubs`
// return these fixed answers (a list: in this order), so no computer starts and no search is paid for.
export async function ask(
	t: EveEvalContext,
	mode: "ask" | "plan" | "full",
	message: string,
	stubs: Record<string, Outcome | Outcome[]> = {},
) {
	const session = await t.session({
		stubs: Object.entries(stubs).map(
			([tool, o]) =>
				({
					id: tool,
					tool,
					...(Array.isArray(o) ? { outcomes: o } : { outcome: o }),
				}) as ToolStub,
		),
	});
	const turn = await session.send(message, {
		clientContext: {
			mode,
			model: "deepseek/deepseek-v4.1-flash",
			reasoning: "low",
			tz: "UTC",
		},
	});
	return { session, turn };
}
