import { userFromBearer } from "@repo/shared/auth";
import { soleMention } from "@repo/shared/groups-input";
import { pickedMcp } from "@repo/shared/mcp";
import {
	findVisionModel,
	isImageModelId,
	pickEffort,
	videoModelId,
} from "@repo/shared/models";
import { parseMediaRef } from "@repo/shared/provider-media";
import { resolveModel } from "@repo/shared/provider-refs";
import { overLimit } from "@repo/shared/rate-limit";
import { agentEvent } from "@repo/shared/schema";
import { localTime, validTimezone } from "@repo/shared/time";
import { and, eq, isNotNull } from "drizzle-orm";
import { type AuthFn, ForbiddenError, localDev } from "eve/channels/auth";
import { defaultEveAuth, eveChannel } from "eve/channels/eve";
import { sessions } from "eve/server";
import { chatHistory } from "../lib/chat-history";
import { db } from "../lib/db";
import { membersOf } from "../lib/group";
import { assertSessionOwner } from "../lib/owner";

const MODES = ["ask", "plan", "full"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
	if (owner) {
		if (owners.size >= MAX_OWNERS)
			owners.delete(owners.keys().next().value ?? "");
		owners.set(sessionId, owner);
	}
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

// eve route auth doesn't check session ownership, so we do.
const appSession: AuthFn<Request> = async (request) => {
	const user = await userFromBearer(request.headers.get("authorization"));
	if (!user) return null;

	const sessionId = /\/session\/([^/?]+)/.exec(
		new URL(request.url).pathname,
	)?.[1];
	const [, limited] = await Promise.all([
		sessionId && assertSessionOwner(() => sessionOwner(sessionId), user.id),
		request.method === "POST" &&
			overLimit(db(), `agent:${user.id}`, 60, 60_000),
	]);
	if (limited) {
		throw new ForbiddenError({
			code: "rate_limited",
			message: "Too many messages. Wait a minute and try again.",
		});
	}
	return {
		authenticator: "neon-auth",
		principalId: user.id,
		principalType: "user",
		attributes: {},
	};
};

export default eveChannel({
	// localDev() only on request: it let LAN devices read sessions tokenless.
	auth: [
		appSession,
		...(process.env.K4_LOCAL_DEV_AUTH === "1" ? [localDev()] : []),
	],
	async onMessage(ctx, message) {
		const auth = defaultEveAuth(ctx);
		const sent = ctx.eve.clientContext;
		if (!auth || !sent || typeof sent !== "object" || Array.isArray(sent)) {
			return { auth };
		}
		const {
			model: modelId,
			reasoning,
			mode,
			reseed,
			vision,
			image,
			video,
			mcp,
			tz,
			chat: chatId,
			chats,
			...rest
		} = sent as Record<string, unknown>;
		const zone = typeof tz === "string" && validTimezone(tz) ? tz : undefined;
		const history =
			!ctx.eve.sessionId && typeof reseed === "string" && auth.principalId
				? await chatHistory(reseed, auth.principalId)
				: undefined;
		const model = resolveModel(modelId);
		const videoPick = videoModelId.safeParse(video);
		const effort = pickEffort(model, reasoning);
		const safeMode = MODES.find((m) => m === mode) ?? "ask";
		const groupChat =
			typeof chatId === "string" && UUID.test(chatId) ? chatId : undefined;
		// Group chat, one member named with @: that member answers this turn itself.
		// Members come from the verified user's own group, never from the client.
		const text =
			typeof message === "string"
				? message
				: message.flatMap((p) => (p.type === "text" ? [p.text] : [])).join(" ");
		// No "@", no lookup: ordinary chats pay nothing.
		const members =
			groupChat && auth.principalId && text.includes("@")
				? await membersOf(groupChat, auth.principalId)
				: null;
		const speaker = members && soleMention(text, members)?.chatId;
		return {
			auth: {
				...auth,
				attributes: {
					...auth.attributes,
					model: model.id,
					mode: safeMode,
					// A Hexlop model, or a model of the user's own key (parseMediaRef).
					vision: parseMediaRef("vision", vision)
						? (vision as string)
						: findVisionModel(vision).id,
					...(isImageModelId(image) || parseMediaRef("image", image)
						? { image: image as string }
						: {}),
					...(videoPick.success
						? { video: videoPick.data }
						: parseMediaRef("video", video)
							? { video: video as string }
							: {}),
					mcp: pickedMcp(mcp),
					...(effort ? { reasoning: effort } : {}),
					...(zone ? { tz: zone } : {}),
					...(groupChat ? { chat: groupChat } : {}),
					...(speaker ? { speaker } : {}),
					...(Array.isArray(chats)
						? {
								chats: [...new Set(chats)]
									.filter(
										(c): c is string =>
											typeof c === "string" && UUID.test(c) && c !== chatId,
									)
									.slice(0, 3),
							}
						: {}),
				},
			},
			// Local time rides with the message so the cached prompt prefix stays stable.
			clientContext: JSON.stringify({
				...rest,
				...(zone ? { userLocalTime: localTime(new Date(), zone) } : {}),
			}),
			...(history?.length ? { history } : {}),
		};
	},
});
