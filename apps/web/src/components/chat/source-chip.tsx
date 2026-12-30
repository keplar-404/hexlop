"use client";
// A link in the agent's words, shown as its site (adapted from Beautiful UI's Streaming Text).
import type { ComponentProps, ReactNode } from "react";
import { defaultComponents } from "streamdown";
import { SiteTile } from "./source-list";
import { domainOf, inLibrary, isBareCite } from "./sources";

type Node = { type?: string; value?: string; children?: Node[] };
const wordsOf = (n?: Node): string =>
	n?.value ?? (n?.children ?? []).map(wordsOf).join("");

// Streamdown's own link: it asks before it opens an address the agent wrote.
const SafeLink = defaultComponents.a as React.ComponentType<
	ComponentProps<"a"> & { node?: Node }
>;

export function SourceLink(
	props: ComponentProps<"a"> & { node?: Node; children?: ReactNode },
) {
	const { href = "", node, children } = props;
	if (!/^https?:/.test(href) || !URL.canParse(href))
		return <SafeLink {...props} />;
	// A file of the user: the chip says which one and where ("report.pdf p. 3").
	const file = inLibrary(href);
	return (
		<>
			{!file && !isBareCite(wordsOf(node), href) && <>{children} </>}
			<SafeLink
				href={href}
				title={href}
				className="mr-0.5 inline-flex h-4.5 max-w-56 -translate-y-px animate-[pop-in_250ms_cubic-bezier(0.23,1,0.32,1)_both] items-center gap-1 rounded-[5px] bg-muted px-[3px] align-middle font-mono text-[10.5px] leading-none font-normal text-muted-foreground no-underline ring-1 ring-border transition-colors hover:bg-accent hover:text-foreground motion-reduce:animate-none"
			>
				<SiteTile url={href} className="size-3 rounded-[3px] text-[7px]" />
				<span className="truncate">
					{file ? wordsOf(node) : domainOf(href)}
				</span>
			</SafeLink>
		</>
	);
}
