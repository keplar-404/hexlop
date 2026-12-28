import { userFromBearer } from "@repo/shared/auth";
import { ownChat } from "@repo/shared/own-chat";
import { resolveModel } from "@repo/shared/provider-refs";
import { overLimit } from "@repo/shared/rate-limit";
import { chat } from "@repo/shared/schema";
import { validTimezone } from "@repo/shared/time";
import { z } from "zod";
import { db } from "../db";
import { MODES } from "../mode";

const Hello = z.object({
	token: z.string().min(1).max(8192),
	chatId: z.uuid(),
	timezone: z.string().refine(validTimezone).catch("UTC"),
	// The picks of the prompt bar, for work handed over in the call. Unknown counts as Ask.
	mode: z.enum(MODES).catch("ask"),
	model: z.string().max(200).optional().catch(undefined),
});

export type Caller = NonNullable<Awaited<ReturnType<typeof callerOf>>>;

// The browser's first message: who calls which agent. Null when it isn't signed in, the agent isn't
// theirs, or they call too often. The token comes here and not in the address, which ends up in logs;
// and since no cookie counts, another site can't open a call in the user's name.
export async function callerOf(first: string) {
	let json: unknown;
	try {
		json = JSON.parse(first);
	} catch {
		return null;
	}
	const hello = Hello.safeParse(json).data;
	const user = hello && (await userFromBearer(`Bearer ${hello.token}`));
	if (!user || (await overLimit(db(), `call:${user.id}`, 10, 60_000)))
		return null;
	const [agent] = await db()
		.select({
			name: chat.title,
			instructions: chat.instructions,
			memory: chat.memory,
		})
		.from(chat)
		.where(ownChat(hello.chatId, user.id))
		.limit(1);
	if (!agent) return null;
	const { chatId, timezone, mode, model } = hello;
	return {
		...agent,
		userId: user.id,
		chatId,
		timezone,
		mode,
		model: resolveModel(model).id,
	};
}
