import type { SearchOutput } from "@repo/shared/tools";
import { defineTool } from "eve/tools";
import { z } from "zod";
import { turnCredits } from "../lib/credits";
import { NO_CREDITS } from "../lib/media";
import { searchWeb } from "../lib/search";

// Replaces eve's built-in web_search with Firecrawl /search.
export default defineTool({
	description:
		"Search the web for current information. Returns ranked results with url, title and snippet. Set `scrape` to also get each page's main content as markdown (slower, use when snippets are not enough).",
	inputSchema: z.object({
		query: z
			.string()
			.min(1)
			.describe("Search query. Supports operators like site:, quotes, -term."),
		limit: z.number().int().min(1).max(10).default(5),
		recency: z
			.enum(["any", "day", "week", "month", "year"])
			.default("any")
			.describe("Only results from the past day/week/month/year."),
		scrape: z.boolean().default(false),
	}),
	label: { start: ({ query }) => `Search the web for “${query}”` },
	async execute({ query, limit, recency, scrape }): Promise<SearchOutput> {
		// An own-key chat runs on at 0 credits; searches are on our key, so they stop.
		if (turnCredits.get().out) throw new Error(NO_CREDITS);
		return searchWeb(query, { limit, recency, scrape });
	},
});
