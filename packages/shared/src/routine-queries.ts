import { and, eq, sql } from "drizzle-orm";
import { type Db, rowsOf } from "./db";
import { MAX_PER_AGENT, MAX_ROUTINES, routine, routineRun } from "./routines";

export async function runOfSession(db: Db, sessionId: string) {
	const [row] = await db
		.select({ run: routineRun, routine })
		.from(routineRun)
		.innerJoin(routine, eq(routine.id, routineRun.routineId))
		.where(eq(routineRun.sessionId, sessionId))
		.limit(1);
	return row ?? null;
}

export async function runById(db: Db, runId: string, userId: string) {
	const [row] = await db
		.select({ run: routineRun, routine })
		.from(routineRun)
		.innerJoin(routine, eq(routine.id, routineRun.routineId))
		.where(and(eq(routineRun.id, runId), eq(routineRun.userId, userId)))
		.limit(1);
	return row ?? null;
}

export async function createRun(
	db: Db,
	r: {
		id: string;
		userId: string;
		name: string;
		instructions: string;
		agentId?: string | null;
	},
	trigger: "schedule" | "test" | "agent" | "event",
) {
	const runId = crypto.randomUUID();
	const chatId = crypto.randomUUID();
	const when = new Date().toISOString().slice(0, 16).replace("T", " ");
	await db.execute(sql`
		with c as (
			-- The run shows its agent's face (the user's own agent only).
			insert into chat (id, user_id, title, avatar)
			values (${chatId}, ${r.userId}, ${`${r.name} · ${when}`},
				(select a.avatar from chat a where a.id = ${r.agentId ?? null} and a.user_id = ${r.userId}))
			returning id
		)
		insert into user_routine_run (id, routine_id, user_id, chat_id, trigger)
		select ${runId}, ${r.id}, ${r.userId}, c.id, ${trigger} from c`);
	return { runId, chatId, prompt: r.instructions };
}

// Why a new routine can't be added to this agent, or null. Spam guard: per user and per agent.
export async function routineCapError(db: Db, userId: string, agentId: string) {
	const [n] = rowsOf<{ total: number; agent: number }>(
		await db.execute(sql`
		select count(*)::int as total, count(*) filter (where agent_id = ${agentId})::int as agent
		from user_routine where user_id = ${userId}`),
	);
	if (n.total >= MAX_ROUTINES)
		return `You can have up to ${MAX_ROUTINES} routines.`;
	if (n.agent >= MAX_PER_AGENT)
		return `An agent can have up to ${MAX_PER_AGENT} routines.`;
	return null;
}

// The database's own cap (migration 0028) refused a parallel insert: its message, else null.
export const capRefusal = (e: unknown) => {
	const m = /routine_cap: ([^\n"]+)/.exec(
		`${(e as Error)?.message}\n${(e as { cause?: Error })?.cause?.message}`,
	);
	return m ? m[1] : null;
};

// A routine insert or update: its row, or the cap's message when the database refused it.
export const rowOrRefusal = <T>(saved: PromiseLike<T[]>) =>
	saved.then(
		([r]) => r,
		(e: unknown): T | string => {
			const refusal = capRefusal(e);
			if (refusal === null) throw e;
			return refusal;
		},
	);

// A routine's agent: one of the user's own agent or group chats, never a run's chat.
// A group's routine runs as the group: its Admin hands work to the members.
export async function ownAgent(db: Db, userId: string, chatId: string) {
	const list = rowsOf(
		await db.execute(sql`
		select c.id from chat c
		where c.id = ${chatId} and c.user_id = ${userId}
		and not exists (select 1 from user_routine_run r where r.chat_id = c.id)
		limit 1`),
	);
	return list.length > 0;
}
