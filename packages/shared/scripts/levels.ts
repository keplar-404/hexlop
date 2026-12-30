import { EFFORTS, type Effort } from "../src/effort-names";
import type { ModelOption } from "../src/models";

// What OpenRouter's /models says about a model's thinking.
export type Reasoning = {
	mandatory?: boolean;
	default_enabled?: boolean;
	supported_efforts?: string[] | null;
	default_effort?: string | null;
	supports_max_tokens?: boolean;
};

// Known levels only, weakest first: the order the pickers show.
export const knownEfforts = (values: readonly string[]): Effort[] =>
	EFFORTS.filter((e) => values.includes(e));

// The levels a model really takes, and the one it starts on.
export function levelsOf(
	r?: Reasoning | null,
): Pick<ModelOption, "efforts" | "defaultEffort"> {
	if (!r) return { efforts: [] };
	// Without a list the model only turns thinking on ("medium" to OpenRouter) or off, unless it takes a
	// token budget: OpenRouter works that out from the level.
	const values =
		r.supported_efforts === null
			? EFFORTS
			: (r.supported_efforts ?? [
					"none",
					...(r.supports_max_tokens ? ["low", "medium", "high"] : ["medium"]),
				]);
	const efforts = knownEfforts(values).filter(
		(e) => e !== "none" || !r.mandatory,
	);
	const start =
		r.default_effort ?? (r.default_enabled === false ? "none" : "medium");
	// Never start above High: Extra high and Max cost the user much more, so they are a choice.
	const cap = efforts.filter(
		(e) => EFFORTS.indexOf(e) <= EFFORTS.indexOf("high"),
	);
	const defaultEffort = cap.find((e) => e === start) ?? cap.at(-1);
	return { efforts, ...(defaultEffort ? { defaultEffort } : {}) };
}
