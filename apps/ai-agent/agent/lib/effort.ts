import type { Effort } from "@repo/shared/effort-names";
import { type LanguageModel, wrapLanguageModel } from "ai";

// The picked thinking level, for the resolver's answer. eve has no "max" and the OpenRouter adapter
// drops eve's `reasoning`, so the model itself puts the level into each call that asks for one.
export function withEffort(
	model: LanguageModel,
	effort: Effort | undefined,
): {
	model: Exclude<LanguageModel, string>;
	reasoning: Exclude<Effort, "max"> | "provider-default";
} {
	if (typeof model === "string") throw new Error(`No adapter for ${model}`);
	if (!effort) return { model, reasoning: "provider-default" };
	return {
		reasoning: effort === "max" ? "xhigh" : effort,
		model: wrapLanguageModel({
			model,
			middleware: {
				specificationVersion: "v4",
				transformParams: async ({ params }) =>
					!params.reasoning || params.reasoning === "provider-default"
						? params
						: {
								...params,
								reasoning: effort,
								// Read by the OpenRouter adapter only.
								providerOptions: {
									...params.providerOptions,
									openrouter: {
										...params.providerOptions?.openrouter,
										reasoning: { effort },
									},
								},
							},
			},
		}),
	};
}
