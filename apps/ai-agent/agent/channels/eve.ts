import { falModel } from "@repo/shared/fal-models";
import { soleMention } from "@repo/shared/groups-input";
import { pickedMcp } from "@repo/shared/mcp";
import {
	findVisionModel,
	isPlatformImageId,
	mediaModels,
	pickEffort,
	videoModelId,
} from "@repo/shared/models";
import { parseMediaRef } from "@repo/shared/provider-media";
import { resolveModel } from "@repo/shared/provider-refs";
import { localTime, validTimezone } from "@repo/shared/time";
import { localDev } from "eve/channels/auth";
import { defaultEveAuth, type EveAuthFn, eveChannel } from "eve/channels/eve";
import { appSession } from "../lib/app-session";
import { chatHistory } from "../lib/chat-history";
import { membersOf } from "../lib/group";
import { HARNESS_RULE } from "../lib/harness";
import { MODES } from "../lib/mode";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// This computer's own requests, for `eve dev`'s terminal and the evals, which replace tools with stubs.
const local = localDev();
const localCaller: EveAuthFn = async (request) => {
	const caller = await local(request);
	return caller ? { ...caller, allowToolStubs: true } : null;
};

export default eveChannel({
	// localCaller only on request: it let LAN devices read sessions tokenless.
	auth: [
		appSession,
		...(process.env.HEXLOP_LOCAL_DEV_AUTH === "1" ? [localCaller] : []),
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
			music,
			mcp,
			tz,
			chat: chatId,
			chats,
			route,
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
					...(isPlatformImageId(image) || parseMediaRef("image", image)
						? { image: image as string }
						: {}),
					...(videoPick.success
						? { video: videoPick.data }
						: falModel("video", video) || parseMediaRef("video", video)
							? { video: video as string }
							: {}),
					...(falModel("music", music) ||
					mediaModels.music.some((m) => m.id === music)
						? { music: music as string }
						: {}),
					mcp: pickedMcp(mcp),
					...(effort ? { reasoning: effort } : {}),
					// One retry after the pinned provider failed: OpenRouter may use any provider.
					...(route === "any" ? { route: "any" } : {}),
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
				computerRule: HARNESS_RULE,
				...(zone ? { userLocalTime: localTime(new Date(), zone) } : {}),
			}),
			...(history?.length ? { history } : {}),
		};
	},
});
