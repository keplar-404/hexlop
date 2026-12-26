import { agentEvent, chat } from "@repo/shared/schema";
import { and, eq, sql } from "drizzle-orm";
import { db } from "./db";

// An approval or question of this user's that still waits for an answer. `chatId` is the agent's chat
// when it was asked there (a Slack thread has its own session).
export async function openInteraction(userId: string, interactionId: string) {
	const [open] = await db()
		.select({
			sessionId: agentEvent.sessionId,
			chatId: chat.id,
			data: agentEvent.data,
			// Set when the turn that asks was started by a meeting, not typed (send-to-chat.ts).
			// eve takes an approval only from the very sender of its turn.
			issuer: sql<string | null>`(
				select d.data->'principal'->>'issuer' from agent_event t
				join agent_event d on d.session_id = t.session_id and d.type = 'delivery.admitted'
					and d.data->>'deliveryId' = t.data->'cause'->>'deliveryId'
				where t.session_id = ${agentEvent.sessionId} and t.type = 'turn.started'
				order by t.line desc limit 1)`,
		})
		.from(agentEvent)
		.leftJoin(
			chat,
			and(eq(chat.eveSessionId, agentEvent.sessionId), eq(chat.userId, userId)),
		)
		.where(
			and(
				eq(agentEvent.userId, userId),
				eq(agentEvent.type, "interaction.opened"),
				sql`${agentEvent.data}->>'interactionId' = ${interactionId}`,
				// A later message replaces what was asked: its old buttons must not say "Approved".
				sql`not exists (select 1 from agent_event s where s.session_id = ${agentEvent.sessionId} and s.type = 'interaction.settled' and s.data->>'interactionId' = ${interactionId})`,
			),
		)
		.limit(1);
	return open ?? null;
}

// What a request to a session answers by button; null for a message, which must never pass for one.
export async function answeredIn(request: Request) {
	const body = (await request
		.clone()
		.json()
		.catch(() => null)) as {
		message?: unknown;
		answers?: { interactionId?: unknown }[];
	} | null;
	const id = body?.message === undefined && body?.answers?.[0]?.interactionId;
	return typeof id === "string" ? id : null;
}
