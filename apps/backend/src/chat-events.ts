import { agentEvent } from "@repo/shared/schema";
import { type AnyColumn, and, eq, gt, sql } from "drizzle-orm";
import { db } from "./db";

// Approvals and questions still waiting for the user in a session.
export const attentionSql = (
	session: AnyColumn,
) => sql<number>`(select count(*)::int from agent_event o
	where o.session_id = ${session} and o.type = 'interaction.opened'
	and not exists (select 1 from agent_event s
		where s.session_id = o.session_id and s.type = 'interaction.settled'
		and s.data->>'interactionId' = o.data->>'interactionId'))`;

// The agent's last reply, trimmed: the sidebar's status line.
// ponytail: walks the session's events backwards via the PK; add a last_reply column if lists get slow.
export const statusSql = (session: AnyColumn, max = 80) => sql<
	string | null
>`(select left(e.data->>'value', ${max}) from agent_event e
	where e.session_id = ${session} and e.type = 'content.completed' and e.data->>'kind' = 'text'
	order by e.line desc, e.index desc limit 1)`;

// One session's saved events, oldest first. Security: PATCH accepts any eveSessionId, so filter by owner.
export const sessionEvents = (
	sessionId: string,
	userId: string,
	after: number,
) =>
	db
		.select({
			line: agentEvent.line,
			index: agentEvent.index,
			type: agentEvent.type,
			scope: agentEvent.scope,
			data: agentEvent.data,
			createdAt: agentEvent.createdAt,
		})
		.from(agentEvent)
		.where(
			and(
				eq(agentEvent.sessionId, sessionId),
				eq(agentEvent.userId, userId),
				gt(agentEvent.line, after),
			),
		)
		.orderBy(agentEvent.line, agentEvent.index);

// Rows saved before `scope` existed can't rebuild the view: replay as before.
export function toEvents(rows: Awaited<ReturnType<typeof sessionEvents>>) {
	return rows.every((e) => e.scope !== null)
		? rows.map((e, i) => ({
				type: e.type,
				scope: e.scope,
				data: e.data,
				meta: {
					position: { line: e.line, index: e.index },
					at: e.createdAt.toISOString(),
					// eve ends a line on an event without this flag.
					...(rows[i + 1]?.line === e.line ? { endOfLine: false } : {}),
				},
			}))
		: [];
}
