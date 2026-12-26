import { userFromBearer } from "@repo/shared/auth";
import { setCapped } from "@repo/shared/capped";
import { overLimit } from "@repo/shared/rate-limit";
import { agentEvent } from "@repo/shared/schema";
import { and, eq, isNotNull } from "drizzle-orm";
import { type AuthFn, ForbiddenError } from "eve/channels/auth";
import { sessions } from "eve/server";
import { db } from "./db";
import { answeredIn, openInteraction } from "./open-interaction";
import { assertSessionOwner } from "./owner";

const owners = new Map<string, string>();

const MAX_OWNERS = 10_000;

// Not `chat`: a browser could save another user's session id there.
async function sessionOwner(sessionId: string): Promise<string | null> {
	const cached = owners.get(sessionId);
	if (cached) return cached;
	const [row] = await db()
		.select({ userId: agentEvent.userId })
		.from(agentEvent)
		.where(
			and(eq(agentEvent.sessionId, sessionId), isNotNull(agentEvent.userId)),
		)
		.limit(1);
	const owner = row?.userId ?? (await ownerFromStream(sessionId));
	if (owner) setCapped(owners, sessionId, owner, MAX_OWNERS);
	return owner;
}

async function ownerFromStream(sessionId: string): Promise<string | null> {
	const controller = new AbortController();
	try {
		const events = sessions
			.attach(sessionId)
			.stream({ startIndex: 0, follow: false, signal: controller.signal });
		for await (const event of events) {
			if (event.type === "delivery.admitted") {
				return (
					(event.data as { principal?: { id?: string } }).principal?.id ?? null
				);
			}
		}
		return null;
	} finally {
		controller.abort();
	}
}

export const assertOwnSession = (sessionId: string, userId: string) =>
	assertSessionOwner(() => sessionOwner(sessionId), userId);

// eve route auth doesn't check session ownership, so we do.
export const appSession: AuthFn<Request> = async (request) => {
	const user = await userFromBearer(request.headers.get("authorization"));
	if (!user) return null;

	const sessionId = /\/session\/([^/?]+)/.exec(
		new URL(request.url).pathname,
	)?.[1];
	const [, limited] = await Promise.all([
		sessionId && assertOwnSession(sessionId, user.id),
		request.method === "POST" &&
			overLimit(db(), `agent:${user.id}`, 60, 60_000),
	]);
	if (limited) {
		throw new ForbiddenError({
			code: "rate_limited",
			message: "Too many messages. Wait a minute and try again.",
		});
	}
	const answered =
		sessionId && request.method === "POST" ? await answeredIn(request) : null;
	const open = answered ? await openInteraction(user.id, answered) : null;
	return {
		authenticator: "neon-auth",
		principalId: user.id,
		principalType: "user",
		...(open?.issuer ? { issuer: open.issuer } : {}),
		attributes: {},
	};
};
