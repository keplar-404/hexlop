import { type Meeting, ownMeeting } from "@repo/shared/meetings";
import { agentEvent } from "@repo/shared/schema";
import { and, eq, sql } from "drizzle-orm";
import { appUserId, db } from "../db";
import { openInteraction } from "../open-interaction";
import { authOf, type Ops } from "../send-to-chat";

type Auth = Parameters<typeof appUserId>[0];

// Joining costs money and shows up in front of others; so does speaking there. Once the meeting is over
// nobody is asked: the tool refuses to say it.
export async function meetingWaits(auth: Auth, input: unknown) {
	const { action, id } = (input ?? {}) as { action?: unknown; id?: unknown };
	if (action !== "say") return action === "join";
	const userId = appUserId(auth);
	if (!userId) return true;
	const m = await ownMeeting(
		db(),
		userId,
		typeof id === "string" ? id : undefined,
	);
	return !m?.endedAt;
}

// The meeting is over: words still waiting for the owner's OK can't be said there any more. Declined, or
// the notes would wait behind them until somebody answers.
export async function dropSay({ attachSession }: Ops, m: Meeting) {
	const data = agentEvent.data;
	// `say` without an id means the latest meeting.
	const latest = (await ownMeeting(db(), m.userId))?.id ?? "";
	const waiting = await db()
		.select({ id: sql<string>`${data}->>'interactionId'` })
		.from(agentEvent)
		.where(
			and(
				eq(agentEvent.userId, m.userId),
				eq(agentEvent.type, "interaction.opened"),
				sql`exists (select 1 from agent_event c where c.session_id = ${agentEvent.sessionId}
					and c.type = 'call.requested'
					and c.data->>'callId' = ${data}->'subject'->>'callId'
					and c.data->'capability'->>'name' = 'meeting'
					and c.data->'input'->>'action' = 'say'
					and coalesce(c.data->'input'->>'id', ${latest}) = ${m.id})`,
			),
		);
	for (const { id } of waiting) {
		const open = await openInteraction(m.userId, id);
		if (!open?.chatId) continue;
		await attachSession(open.sessionId).respond(
			[{ interactionId: id, optionId: "deny" }],
			{
				auth: authOf({
					userId: m.userId,
					chatId: open.chatId,
					mode: "ask",
					model: m.model,
					timezone: m.timezone,
					from: {},
					note: "",
					issuer: open.issuer,
				}),
			},
		);
	}
}
