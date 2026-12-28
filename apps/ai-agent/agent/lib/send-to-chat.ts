import { nextSession } from "@repo/shared/chat-session";
import type { Picks } from "@repo/shared/messengers";
import { ownChat } from "@repo/shared/own-chat";
import { chat } from "@repo/shared/schema";
import { localTime } from "@repo/shared/time";
import {
	type MessageContent,
	type RouteHandlerArgs,
	SessionStrandedError,
} from "eve/channels";
import { SessionNotActiveError } from "eve/sessions";
import { assertOwnSession } from "./app-session";
import { chatHistory } from "./chat-history";
import { db } from "./db";
import { HARNESS_RULE } from "./harness";

export type Ops = Pick<RouteHandlerArgs, "from" | "attachSession">;

export type Sender = {
	userId: string;
	chatId: string;
	mode: string;
	model: string | null;
	picks?: Picks;
	timezone: string;
	// Marks the turn, so its replies go back to where it was asked (hooks/messengers.ts, channels/slack.ts).
	from: Record<string, string>;
	// What the model should know about where the user is writing from.
	note: string;
	// Set when the user didn't write it. eve then takes it for somebody else's message: it waits for the
	// running turn to end, and can't steer that turn or cancel an approval in it. The user's answer to an
	// approval in such a turn has to carry it too (open-interaction.ts).
	issuer?: string | null;
};

// eve dev leaves sessions from its previous start asleep; they never answer again.
const isDead = (e: unknown) =>
	SessionNotActiveError.is(e) ||
	SessionStrandedError.is(e) ||
	(e as Error | undefined)?.name === "DevelopmentRunUnavailableError";

export const authOf = (s: Sender) => ({
	authenticator: "neon-auth",
	principalId: s.userId,
	principalType: "user" as const,
	...(s.issuer ? { issuer: s.issuer } : {}),
	attributes: {
		mode: s.mode,
		chat: s.chatId,
		tz: s.timezone,
		...(s.model ? { model: s.model } : {}),
		...s.picks,
		...s.from,
	},
});

// Beside every such message: in the long instructions a small model missed it (real test, 2026-12-28).
const NEEDS_HANDS =
	'When a page on the computer needs the user (sign-in, captcha, 2FA, payment), always call `ask_question`: name the page, tell them to open this chat on the website and click "Take control" in the Computer panel, and give the options "Done" and "Skip it". Go on after "Done".';

export const contextOf = (s: Sender) => [
	JSON.stringify({
		where: s.note,
		computerNeedsUser: NEEDS_HANDS,
		computerRule: HARNESS_RULE,
		userLocalTime: localTime(new Date(), s.timezone),
	}),
];

// Puts a message from outside the website into an agent's chat: the same session the website shows,
// or a new one when that one ended. Null when the chat isn't this user's, else eve's receipt.
export async function sendToChat(
	{ from, attachSession }: Ops,
	sender: Sender,
	message: MessageContent,
	idempotencyKey: string,
) {
	const { userId, chatId } = sender;
	const [row] = await db()
		.select({ title: chat.title, session: chat.eveSessionId })
		.from(chat)
		.where(ownChat(chatId, userId))
		.limit(1);
	if (!row) return null;
	const options = {
		auth: authOf(sender),
		idempotencyKey,
		context: contextOf(sender),
	};
	if (row.session) {
		await assertOwnSession(row.session, userId);
		try {
			const session = attachSession(row.session);
			return await session.send(message, options);
		} catch (e) {
			// Ended (idle for days) or made by an older version: carry on in a new one.
			if (!isDead(e)) throw e;
		}
	}
	const history = await chatHistory(chatId, userId);
	// A new address each time: the chat's own id would still lead to the session that /clear wiped.
	// ponytail: two first messages at the same moment make two sessions (the later one is the chat's).
	const delivery = await from(`chat:${chatId}:${idempotencyKey}`).send(
		message,
		{
			...options,
			title: row.title,
			...(history?.length ? { history } : {}),
		},
	);
	await db()
		.update(chat)
		.set(nextSession(delivery.sessionId))
		.where(ownChat(chatId, userId));
	return delivery;
}
