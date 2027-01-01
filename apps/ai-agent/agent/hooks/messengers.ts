import { chatPath } from "@repo/shared/paths";
import { call } from "eve/events";
import { defineHook, type HookContext } from "eve/hooks";
import { pushReply, pushRequest, targetsOf } from "../lib/messenger/push";
import { savedFiles } from "../lib/saved-file";
import { site } from "../lib/site";

type Target = Awaited<ReturnType<typeof targetsOf>>[number];

// A turn asked in a messenger answers there too; what waits for the user (`asks`) also comes from website
// chats. Sending must never break the turn: it is saved anyway.
async function push(
	ctx: HookContext,
	send: (to: Target, chatId: unknown) => Promise<unknown>,
	asks = false,
) {
	if (ctx.session.parent) return;
	const auth = ctx.session.auth.current;
	const failed = (e: unknown) =>
		console.error("not sent to the messenger", ctx.session.id, e);
	const targets = await targetsOf(auth, asks).catch(failed);
	// Each on its own: one that is down must not hold back the other.
	await Promise.all(
		(targets ?? []).map((to) => send(to, auth?.attributes.chat).catch(failed)),
	);
}

export default defineHook({
	events: {
		"turn.started": (_event, ctx) => push(ctx, ({ out }) => out.busy()),
		"call.requested": (_event, ctx) => push(ctx, ({ out }) => out.busy()),
		"content.completed"({ data }, ctx) {
			const text = data.kind === "text" && String(data.value ?? "").trim();
			if (!text) return;
			return push(ctx, ({ link, out }, chatId) =>
				pushReply(link, out, chatId, text),
			);
		},
		"call.settled"({ data }, ctx) {
			const files = savedFiles(data.output, call(ctx.view, data.callId)?.name);
			if (!files.length) return;
			return push(ctx, async ({ out }, chatId) => {
				const page = site(chatPath(String(chatId)));
				for (const file of files) await out.file(file, page);
			});
		},
		"interaction.opened"({ data }, ctx) {
			// eve's usage limit is answered by the website, never shown (open-requests.tsx).
			if (data.request.kind === "budget") return;
			const callId = "callId" in data.subject ? data.subject.callId : undefined;
			const asked = callId ? call(ctx.view, callId) : undefined;
			return push(
				ctx,
				({ link, out }, chatId) => pushRequest(link, out, data, asked, chatId),
				true,
			);
		},
		"turn.settled": ({ data }, ctx) =>
			push(ctx, async ({ out }) => {
				await out.idle();
				if (data.outcome === "failed")
					await out.say(
						data.error?.message ?? "Something went wrong. Try again.",
					);
			}),
		// A model call that fails for good ends the session, and its turn only says "cancelled".
		"session.ended"({ data }, ctx) {
			if (data.outcome !== "failed") return;
			return push(ctx, ({ out }) =>
				out.say(
					`I couldn't finish that: ${(data.error?.message ?? "something went wrong").replace(/\.+$/, "")}. Send it again, or choose another model with ${out.typed("model")}.`,
				),
			);
		},
	},
});
