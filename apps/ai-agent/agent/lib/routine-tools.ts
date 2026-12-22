import { type DynamicToolEntry, defineDynamic } from "eve/tools";
import { notInPlan } from "./mode";
import { type Run, routineRunOf } from "./routine";

type TurnCtx = {
	turn?: { id: string } | null;
	session: Parameters<typeof routineRunOf>[0];
	memo: (key: string, fn: () => Promise<Run>) => Promise<Run>;
};

// This turn's routine run, or null. One memo key per turn, shared by the tools and instructions.
export const turnRun = async (ctx: TurnCtx) =>
	ctx.turn
		? ctx.memo(`routine:${ctx.turn.id}`, () => routineRunOf(ctx.session))
		: null;

// A tool of an agent's own chat: hidden in helpers, routine runs and Plan mode.
export const outsideRuns = <T extends DynamicToolEntry>(tool: T) =>
	defineDynamic(async (ctx) => {
		if (ctx.session.parent || !notInPlan(tool)(ctx)) return null;
		return (await turnRun(ctx)) ? null : tool;
	});

// A tool only a routine run gets, made for that run.
export const insideRuns = <T extends DynamicToolEntry>(
	make: (found: NonNullable<Run>, sessionId: string) => T,
) =>
	defineDynamic(async (ctx) => {
		const found = await turnRun(ctx);
		return found ? make(found, ctx.session.id) : null;
	});
