import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { credits, OutOfCredits } from "@repo/shared/credits";
import { findModel, NO_TRAINING, pickEffort } from "@repo/shared/models";
import { decryptKey } from "@repo/shared/provider-keys";
import {
	parseRef,
	providerModels,
	resolveModel,
} from "@repo/shared/provider-refs";
import { type defineAgent, defineDynamic } from "eve";
import { stopped, turnCredits } from "./credits";
import { appUserId, db } from "./db";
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
	const held = turnCredits.get();
	const own = parseRef(attrs.model);
	// One plan read per turn.
	const plan = (id: string) =>
		ctx.memo(
			["plan", ctx.turn?.id ?? null],
			async () => (await credits(db(), id)).plan,
		);
	if (await stopped(held, !!own, plan))
		throw own
			? new Error(
					"Chat on your own API keys needs a plan. Choose one in Settings > Plan & usage.",
				)
			: new OutOfCredits();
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
			model: await userModel(own.provider, model, {
				secret: JSON.parse(decryptKey(userId, own.provider.id, saved.sealed)),
				config: saved.config,
			}),
			reasoning:
				pickEffort(resolveModel(attrs.model), attrs.reasoning) ??
				"provider-default",
			modelContextWindowTokens: model.contextWindow,
		};
	}
	const model = findModel(attrs.model);
	return {
		model: openrouter(model.id, {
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
		reasoning: pickEffort(model, attrs.reasoning) ?? "provider-default",
		modelContextWindowTokens: model.contextWindow,
	};
});
