import type { SearchOutput } from "@repo/shared/tools";

const SINCE = {
	any: undefined,
	day: "qdr:d",
	week: "qdr:w",
	month: "qdr:m",
	year: "qdr:y",
};

// Firecrawl /search, for the web_search tool and for a call's own searches.
export async function searchWeb(
	query: string,
	{ limit = 5, recency = "any" as keyof typeof SINCE, scrape = false } = {},
): Promise<SearchOutput> {
	const { Firecrawl } = await import("firecrawl");
	const client = new Firecrawl({
		apiKey: process.env.FIRECRAWL_API_KEY || undefined,
	});
	const data = await client.search(query, {
		limit,
		tbs: SINCE[recency],
		...(scrape
			? { scrapeOptions: { formats: ["markdown"], onlyMainContent: true } }
			: {}),
	});
	return {
		query,
		results: (data.web ?? []).map((r) => {
			const doc = r as {
				url?: string;
				title?: string;
				description?: string;
				markdown?: string;
				metadata?: {
					title?: string;
					sourceURL?: string;
					url?: string;
					description?: string;
				};
			};
			return {
				url: doc.url ?? doc.metadata?.sourceURL ?? doc.metadata?.url ?? "",
				title: doc.title ?? doc.metadata?.title ?? "",
				// Scraped results can hold the whole page here (132 KB seen).
				snippet: (doc.description ?? doc.metadata?.description ?? "").slice(
					0,
					500,
				),
				// shortcut: hard 8k cap per page keeps the context small, raise if answers miss detail.
				...(doc.markdown ? { markdown: doc.markdown.slice(0, 8000) } : {}),
			};
		}),
	};
}
