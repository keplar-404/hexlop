import { sql } from "drizzle-orm";
import { type Db, rowsOf } from "./db";
import { FILE_TOOLS } from "./files";

export const STEP_DAYS = 14;
const SESSIONS = 200;

// Deletes what the agent did (thinking, tool calls, token counts) in turns older than `before`.
// What stays: the messages, the replies, and the calls whose result the chat shows as part of the
// reply (files, images, videos, a group member's answer). `model.requested` stays too: eve hangs
// each reply on it. Whole sessions at a time, so an answered question never loses only its answer
// (it would count as still waiting). Returns how many sessions it cleaned.
export async function deleteOldSteps(
	db: Db,
	before = new Date(Date.now() - STEP_DAYS * 86_400_000),
) {
	const cut = sql`${before.toISOString()}::timestamp`;
	const rows = await db.execute<{ n: number }>(sql`
		with s as materialized (
			select distinct session_id from (
				select session_id from agent_event
				where type = 'model.started' and created_at < ${cut}
				order by created_at limit 5000) o
			limit ${SESSIONS}
		), keep as materialized (
			select e.session_id, e.data->>'callId' id from agent_event e join s using (session_id)
			where e.type = 'call.requested' and (
				e.data->'capability'->>'name' in ${[...FILE_TOOLS, "visual_replay"]}
				or (e.data->'capability'->>'name' = 'agent'
					and e.data->'input'->>'message' like 'You are the chat agent "%'))
		), answered as materialized (
			select e.session_id, e.data->>'interactionId' id from agent_event e join s using (session_id)
			where e.type = 'interaction.settled' and e.created_at < ${cut}
		), gone as (
			delete from agent_event e using s
			where e.session_id = s.session_id and e.created_at < ${cut} and (
				e.type in ('model.started', 'model.retried', 'model.settled', 'usage.recorded',
					'response.submitted', 'response.admitted', 'response.settled')
				or (e.type = 'content.completed' and e.data->>'phase' = 'narration')
				or (e.type in ('call.requested', 'call.started', 'call.settled') and not exists (
					select 1 from keep k where k.session_id = e.session_id and k.id = e.data->>'callId'))
				or (e.type in ('interaction.opened', 'interaction.settled') and exists (
					select 1 from answered a
					where a.session_id = e.session_id and a.id = e.data->>'interactionId')))
		)
		select count(*)::int n from s`);
	return rowsOf<{ n: number }>(rows)[0]?.n ?? 0;
}
