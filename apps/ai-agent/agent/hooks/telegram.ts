import { call } from "eve/events";
import { defineHook, type HookContext } from "eve/hooks";
import { savedFiles } from "../lib/saved-file";
import { telegram } from "../lib/telegram/api";
import {
	askedFrom,
	pushFile,
	pushReply,
	pushRequest,
} from "../lib/telegram/push";

type Target = NonNullable<Awaited<ReturnType<typeof askedFrom>>>;

// A turn asked on Telegram answers there too. Sending must never break the turn: it is saved anyway.
async function push(
	ctx: HookContext,
	send: (link: Target, chatId: unknown) => Promise<unknown>,
) {
	if (ctx.session.parent) return;
	const auth = ctx.session.auth.current;
	try {
		const link = await askedFrom(auth);
		if (link) await send(link, auth?.attributes.chat);
	} catch (e) {
		console.error("not sent to Telegram", ctx.session.id, e);
	}
}

const typing = (link: Target) =>
	telegram("sendChatAction", { chat_id: link.externalId, action: "typing" });

export default defineHook({
	events: {
		"turn.started": (_event, ctx) => push(ctx, typing),
		"call.requested": (_event, ctx) => push(ctx, typing),
		"content.completed"({ data }, ctx) {
			const text = data.kind === "text" && String(data.value ?? "").trim();
			if (!text) return;
			return push(ctx, (link, chatId) => pushReply(link, chatId, text));
		},
		"call.settled"({ data }, ctx) {
			const files = savedFiles(data.output);
			if (!files.length) return;
			return push(ctx, async (link, chatId) => {
				for (const file of files) await pushFile(link, file, chatId);
			});
		},
		"interaction.opened"({ data }, ctx) {
			// eve's usage limit is answered by the website, never shown (open-requests.tsx).
			if (data.request.kind === "budget") return;
			const callId = "callId" in data.subject ? data.subject.callId : undefined;
			const asked = callId ? call(ctx.view, callId) : undefined;
			return push(ctx, (link) => pushRequest(link, data, asked));
		},
		"turn.settled"({ data }, ctx) {
			if (data.outcome !== "failed") return;
			return push(ctx, (link) =>
				pushReply(
					link,
					undefined,
					data.error?.message ?? "Something went wrong. Try again.",
				),
			);
		},
	},
});
