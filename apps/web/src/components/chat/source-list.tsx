"use client";
// Where an answer came from (adapted from Beautiful UI, see THIRD_PARTY_NOTICES.md).
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { domainOf, type Source } from "./sources";

// The site's first letter, not its icon: loading icons would tell each site who reads the answer.
export function SiteTile({
	url,
	className,
}: {
	url: string;
	className?: string;
}) {
	return (
		<span
			aria-hidden
			className={cn(
				"flex size-4 shrink-0 items-center justify-center rounded-[4px] bg-primary font-sans text-[9px] leading-none font-bold text-primary-foreground uppercase",
				className,
			)}
		>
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
			className="h-6 gap-1.5 rounded-md px-1 text-xs font-normal text-muted-foreground"
		>
			<span aria-hidden className="flex -space-x-1">
				{[...new Map(sources.map((s) => [domainOf(s.url), s.url])).values()]
					.slice(0, 3)
					.map((url) => (
						<SiteTile
							key={url}
							url={url}
							className="size-3.5 rounded-full text-[8px] ring-[1.5px] ring-background"
						/>
					))}
			</span>
			{sources.length} {sources.length === 1 ? "source" : "sources"}
		</Button>
	);
}

export function SourceList({ sources }: { sources: Source[] }) {
	return (
		<ul className="flex max-w-lg animate-in flex-col rounded-[10px] bg-muted/50 p-1 ring-1 ring-border/60 duration-300 fade-in slide-in-from-top-1 motion-reduce:animate-none">
			{sources.map((s) => (
				<li key={s.url}>
					<a
						href={s.url}
						target="_blank"
						rel="noreferrer"
						title={s.snippet}
						className="group flex items-center gap-2 rounded-md px-1.5 py-1 text-xs text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
					>
						<SiteTile url={s.url} />
						<span className="min-w-0 truncate underline-offset-2 group-hover:underline">
							{s.title || domainOf(s.url)}
						</span>
						<span className="ml-auto max-w-2/5 shrink-0 truncate font-mono text-[10.5px]">
							{domainOf(s.url)}
						</span>
					</a>
				</li>
			))}
		</ul>
	);
}
