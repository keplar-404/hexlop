import { sql } from "drizzle-orm";
import { setCapped } from "./capped";
import { agentName } from "./computer";
import { type Db, rowsOf } from "./db";

type AgentChat = { chatId?: string; title: string };
// Agent user name -> its chat; helpers a chat started carry that chat.
const chats = new Map<string, AgentChat>();
const asked = new Map<string, number>(); // a name with no chat yet is looked up once a minute
async function learnChats(db: Db, userId: string) {
	const rows = await db.execute(sql`
		with recursive tree(id, chat_id, title) as (
			select eve_session_id, id, title from chat where user_id = ${userId} and eve_session_id is not null
			union
			select e.data->>'sessionId', t.chat_id, t.title from agent_event e join tree t on e.session_id = t.id
			where e.user_id = ${userId} and e.type = 'child.opened' and e.data->>'sessionId' is not null
		)
		select id, chat_id, title from tree`);
	for (const r of rowsOf<{ id: string; chat_id: string; title: string | null }>(
		rows,
	))
		setCapped(
			chats,
			agentName(r.id),
			{ chatId: r.chat_id, title: r.title || "New chat" },
			5_000,
		);
}

// The chats behind these agent user names.
export async function agentChats(db: Db, userId: string, names: string[]) {
	const now = Date.now();
	const unknown = names.filter(
		(n) => !chats.has(n) && now - (asked.get(n) ?? 0) > 60_000,
	);
	if (unknown.length > 0) {
		for (const n of unknown) setCapped(asked, n, now, 5_000);
		await learnChats(db, userId);
	}
	return names.map((n): AgentChat => chats.get(n) ?? { title: "Agent" });
}
