import { appCache } from "@repo/shared/schema";
import { and, eq, sql } from "drizzle-orm";
import { appUserId, db } from "../db";

type Auth =
	| {
			authenticator: string;
			principalId: string;
			attributes?: Record<string, unknown>;
	  }
	| null
	| undefined;

// By chat, not session: helpers the agent starts during a call are in the call too.
const keyOf = (auth: Auth) => {
	const userId = appUserId(auth);
	return userId ? `call:${userId}:${auth?.attributes?.chat ?? ""}` : null;
};

const names = (list: string) => new Set(list.split(" "));
// Once people talk to the agent, their words could steer it, and the browser is signed in to the
// owner's sites: only tools that can't reach anything of the owner's stay on.
const TALKING = names("voice web_search web_fetch time calculate ask_question");
// Before that it has to get into the call, on the computer.
const JOINING = names(
	"browser app computer_shell computer_app computer_browser find_my_skill load_skill read_skill_file search_skill",
);
// The agent forgot to stop.
const OVER = sql`${appCache.updatedAt} < now() - interval '10 minutes'`;

export type Stage = "joining" | "talking";
export const offInCall = (tool: string, stage: Stage) =>
	!TALKING.has(tool) &&
	!(stage === "joining" && JOINING.has(tool)) &&
	!tool.startsWith("eve__");

// On until `voice` stop, or 10 minutes after the last start or talk (the agent forgot to stop).
export async function onCall(auth: Auth): Promise<Stage | null> {
	const key = keyOf(auth);
	if (!key) return null;
	const [row] = await db()
		.select({ stage: appCache.data })
		.from(appCache)
		.where(and(eq(appCache.key, key), sql`not ${OVER}`));
	// Anything unknown counts as the stricter one.
	return row ? (row.stage === "joining" ? "joining" : "talking") : null;
}

// A new `start` during a talk must not open the browser again: only `stop` does.
export async function keepCall(auth: Auth, stage: Stage) {
	const key = keyOf(auth);
	if (!key) return;
	await db()
		.insert(appCache)
		.values({ key, data: stage })
		.onConflictDoUpdate({
			target: appCache.key,
			set: {
				updatedAt: sql`now()`,
				data:
					stage === "talking"
						? stage
						: sql`case when ${OVER} then excluded.data else ${appCache.data} end`,
			},
		});
}

export async function endCall(auth: Auth) {
	const key = keyOf(auth);
	if (key) await db().delete(appCache).where(eq(appCache.key, key));
}
