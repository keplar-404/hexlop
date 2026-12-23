"use client";
// Where an answer came from (adapted from Beautiful UI, see THIRD_PARTY_NOTICES.md).
import { ArrowUpRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { domainOf, type Source } from "./sources";

// The site's first letter, not its icon: loading icons would tell each site who reads the answer.
function Tile({ url }: { url: string }) {
	return (
		<span className="flex size-4 shrink-0 items-center justify-center rounded-[5px] bg-primary/20 text-[9px] font-bold text-foreground uppercase ring-2 ring-background">
			{domainOf(url)[0]}
		</span>
	);
}

export function SourcesToggle({
	sources,
	open,
	onToggle,
}: {
	sources: Source[];
	open: boolean;
	onToggle: () => void;
}) {
	return (
		<Button
			variant="ghost"
			size="sm"
			aria-expanded={open}
			onClick={onToggle}
			className="gap-2 px-2 text-xs font-normal text-muted-foreground"
		>
			<span aria-hidden className="flex -space-x-1">
				{[...new Map(sources.map((s) => [domainOf(s.url), s.url])).values()]
					.slice(0, 3)
					.map((url) => (
						<Tile key={url} url={url} />
					))}
			</span>
			{sources.length} {sources.length === 1 ? "source" : "sources"}
		</Button>
	);
}

export function SourceCards({ sources }: { sources: Source[] }) {
	return (
		<div className="@container">
			<ul className="grid gap-2 @lg:grid-cols-2">
				{sources.map((s, i) => (
					<li
						key={s.url}
						className="min-w-0 animate-in fill-mode-both fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
						style={{ animationDelay: `${Math.min(i, 6) * 50}ms` }}
					>
						<a
							href={s.url}
							target="_blank"
							rel="noreferrer"
							className="group flex h-full flex-col rounded-xl border bg-card outline-none transition-colors hover:border-foreground/20 focus-visible:ring-2 focus-visible:ring-ring"
						>
							<span className="truncate border-b px-3 py-2 text-[13px] font-medium">
								{s.title || domainOf(s.url)}
							</span>
							{s.snippet && (
								<span className="line-clamp-2 px-3 pt-2 text-xs leading-relaxed break-words text-muted-foreground">
									{s.snippet}
								</span>
							)}
							<span className="mt-auto flex items-center gap-1.5 px-3 py-2 text-xs text-muted-foreground group-hover:text-foreground">
								<Tile url={s.url} />
								<span className="truncate">{domainOf(s.url)}</span>
								<ArrowUpRightIcon className="size-3 shrink-0" />
							</span>
						</a>
					</li>
				))}
			</ul>
		</div>
	);
}
