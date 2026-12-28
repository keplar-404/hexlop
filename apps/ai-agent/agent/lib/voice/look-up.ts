import { holdMedia, NO_CREDITS } from "../media";
import { searchWeb } from "../search";
import type { newFillers } from "./fillers";

const SEARCH_USD = 0.005;

// A web search made during a call, paid like a media call: it runs while the agent keeps talking.
export async function lookUp(userId: string, query: string) {
	const hold = await holdMedia(userId, SEARCH_USD);
	if (!hold) return NO_CREDITS;
	try {
		const { results } = await searchWeb(query, { limit: 3 });
		await hold.pay(SEARCH_USD, "Call · web search");
		return results.map((r) => `${r.title}: ${r.snippet}`).join("\n");
	} catch {
		return "The search failed.";
	} finally {
		await hold.free();
	}
}

// Searches beside the talk: says that it is checking at once, and again when it takes long. The
// result comes as news.
export function newSearch(
	userId: string,
	tell: (text: string) => void,
	add: (who: "note", text: string) => void,
	filler: ReturnType<typeof newFillers>["say"],
	// Nobody is speaking and the call is still on.
	quiet: () => boolean,
) {
	let running = 0;
	return {
		busy: () => running > 0,
		// `said`: what the answer that asked for the search said already.
		start(query: string, said: string) {
			running++;
			const words = said || filler("check");
			if (words)
				add(
					"note",
					`Searching for "${query}"; the result isn't here yet. You said: "${words}"`,
				);
			else tell(`Searching for "${query}". Say so in a few words and go on.`);
			const still = setTimeout(() => quiet() && filler("still"), 6000);
			void lookUp(userId, query).then((found) => {
				clearTimeout(still);
				running--;
				tell(
					`Found for "${query}": ${found}\nTell them the answer to what they asked now, in one sentence. If you said something else about it before, that was a guess: correct it.`,
				);
			});
		},
	};
}
