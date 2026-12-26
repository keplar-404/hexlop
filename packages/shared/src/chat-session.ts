import { sql } from "drizzle-orm";
import { chat } from "./schema";

// Past sessions a chat keeps (each one's turns stay readable); older ones are dropped.
export const MAX_PAST_SESSIONS = 20;

// A new session replaces an ended one: keep the old one's turns reachable, the newest
// MAX_PAST_SESSIONS of them (the past route reads each one).
export const nextSession = (eveSessionId: string) => ({
	eveSessionId,
	pastSessions: sql`case when ${chat.eveSessionId} is not null and ${chat.eveSessionId} <> ${eveSessionId} then (array_append(${chat.pastSessions}, ${chat.eveSessionId}))[greatest(cardinality(${chat.pastSessions}) + 2 - ${MAX_PAST_SESSIONS}, 1):] else ${chat.pastSessions} end`,
});
