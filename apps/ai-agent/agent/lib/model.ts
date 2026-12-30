import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { OutOfCredits } from "@repo/shared/credits";
import { modalLlm } from "@repo/shared/modal-llm";
import { findModel, NO_TRAINING, pickEffort } from "@repo/shared/models";
import { decryptKey } from "@repo/shared/provider-keys";
import {
	parseRef,
	providerModels,
	resolveModel,
} from "@repo/shared/provider-refs";
import { type defineAgent, defineDynamic } from "eve";
import { modelStops, turnCredits } from "./credits";
import { appUserId } from "./db";
import { withEffort } from "./effort";
import { savedCreds } from "./own";
import { userModel } from "./providers";

const openrouter = createOpenRouter({ apiKey: process.env.OPENROUTER_API_KEY });

// The turn's model: the user's own provider key, or ours through OpenRouter.
export const agentModel: Extract<
	Parameters<typeof defineAgent>[0]["model"],
	ReturnType<typeof defineDynamic>
> = defineDynamic(async (ctx) => {
	const attrs = ctx.session.auth.current?.attributes ?? {};
	// Credits module: hooks/credits.ts reserved this turn's credits; none left stops the next model call.
	const own = parseRef(attrs.model);
	if (modelStops(turnCredits.get(), !!own)) throw new OutOfCredits();
	if (own) {
		const userId = appUserId(ctx.session.auth.current);
		if (!userId) throw new Error("Sign in to use your own providers.");
		// Memo keeps only sealed secrets; decrypt on each call.
		const saved = await ctx.memo(
			["provider-key", own.provider.id, ctx.turn?.id ?? null],
			() => savedCreds(userId, own.provider.id),
		);
		if (!saved)
			throw new Error(
				`Add your ${own.provider.name} details in Settings > Model providers.`,
			);
		const model = providerModels(own.provider, saved.config).find(
			(m) => m.id === own.model.id,
		);
		if (!model)
			throw new Error(
				`${own.model.id} isn't one of your ${own.provider.name} models.`,
			);
		return {
			...withEffort(
				await userModel(own.provider, model, {
					secret: JSON.parse(decryptKey(userId, own.provider.id, saved.sealed)),
					config: saved.config,
				}),
				pickEffort(resolveModel(attrs.model), attrs.reasoning),
			),
			modelContextWindowTokens: model.contextWindow,
		};
	}
	const model = findModel(attrs.model);
	const effort = pickEffort(model, attrs.reasoning);
	if (model.modal)
		return {
			...withEffort(
				createOpenAICompatible({
					name: "modal",
					...modalLlm(model.modal),
					// Billing needs the token counts; the key keeps a chat on one server, so its cache stays warm.
					includeUsage: true,
					headers: { "Modal-Routing-Affinity-Key": ctx.session.id },
				})(model.id.slice("modal/".length)),
				effort,
			),
			modelContextWindowTokens: model.contextWindow,
		};
	return {
		...withEffort(
			openrouter(model.id, {
				...(model.id.startsWith("anthropic/")
					? { cache_control: { type: "ephemeral" as const } }
					: {}),
				extraBody: {
					// session_id keeps one provider so its prompt cache stays warm.
					session_id: ctx.session.id,
					// Pinned to the model's provider; others only when the user chose to retry elsewhere.
					provider: {
						...NO_TRAINING,
						...(model.endpoint
							? {
									order: [model.endpoint],
									allow_fallbacks: attrs.route === "any",
								}
							: {}),
					},
				},
			}),
			effort,
		),
		modelContextWindowTokens: model.contextWindow,
	};
});
