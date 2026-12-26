import { holdMedia, NO_CREDITS } from "../media";
import { searchWeb } from "../search";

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
