import type { SearchOutput } from "@repo/shared/tools";
import type { EveMessage } from "eve/react";

export type Source = { url: string; title: string; snippet?: string };

const bare = (url: string) => url.replace(/[#?].*$/, "").replace(/\/+$/, "");

export const domainOf = (url: string) =>
	new URL(url).hostname.replace(/^www\./, "");

// A link that only points at its source ("1", "source", the address itself): the chip says it all.
export const isBareCite = (words: string, url: string) => {
	const w = words
		.trim()
		.toLowerCase()
		.replace(/^\[|\]$/g, "");
	return (
		!w ||
		/^(\d{1,2}|sources?|links?|here)$/.test(w) ||
		bare(w)
			.replace(/^https?:\/\//, "")
			.replace(/^www\./, "")
			.split("/")[0] === domainOf(url)
	);
};

// The pages a reply stands on: those it links to that a search found or that the agent opened,
// then the other pages it opened. A link the agent never looked at is not a source.
export function turnSources(
	parts: EveMessage["parts"],
	reply: string,
): Source[] {
	const seen = new Map<string, Source>();
	const opened: string[] = [];
	for (const p of parts) {
		if (p.type !== "tool" || p.state !== "completed") continue;
		if (p.name === "web_search")
			for (const r of (p.output as SearchOutput | undefined)?.results ?? [])
				if (URL.canParse(r.url) && /^https?:/.test(r.url))
					seen.set(bare(r.url), r);
		if (p.name !== "web_fetch") continue;
		const url = (p.input as { url?: unknown } | undefined)?.url;
		if (typeof url !== "string" || !URL.canParse(url)) continue;
		if (!/^https?:/.test(url)) continue;
		opened.push(bare(url));
		if (!seen.has(bare(url)))
			seen.set(bare(url), {
				url,
				title: `${domainOf(url)}${new URL(url).pathname.replace(/\/$/, "")}`,
			});
	}
	const linked = [...reply.matchAll(/https?:\/\/[^\s)<>"\]|*]+/g)].map((m) =>
		bare(m[0].replace(/[.,;:]+$/, "")),
	);
	return [...new Set([...linked, ...opened])].flatMap((u) => seen.get(u) ?? []);
}
