"use client";

import { KeyRoundIcon } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ProviderLogo } from "./provider-logo";

// A picker's maker rail: our makers, a line, then the user's own keys.
export function PickerRail({
	groups,
	group,
	onPick,
}: {
	groups: string[];
	group: string | null;
	onPick: (g: string) => void;
}) {
	const railItem = (g: string, icon: ReactNode, name: string) => (
		<button
			key={g}
			type="button"
			aria-pressed={group === g}
			aria-label={name}
			title={name}
			onClick={() => onPick(g)}
			className={cn(
				"relative grid size-9 shrink-0 place-items-center rounded-lg outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 [&_img]:size-4.5",
				group === g
					? "bg-foreground/10"
					: "opacity-70 hover:bg-foreground/5 hover:opacity-100",
			)}
		>
			{icon}
		</button>
	);
	return (
		<nav
			aria-label="Makers"
			className="flex w-13 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r py-2 [scrollbar-width:none]"
		>
			{[
				...groups.filter((g) => !g.startsWith("byok:")),
				...groups.filter((g) => g.startsWith("byok:")),
			].map((g, i, all) => {
				const own = g.startsWith("byok:");
				// Our makers first; a gap and a line; then the user's own keys.
				const first = own && (i === 0 || !all[i - 1].startsWith("byok:"));
				const name = own ? g.slice(5) : g;
				const item = railItem(
					g,
					<>
						<ProviderLogo provider={name} />
						{own && (
							<KeyRoundIcon className="absolute right-1 bottom-1 size-2.5 text-muted-foreground" />
						)}
					</>,
					own ? `${name} (your key)` : name,
				);
				return first && i > 0 ? (
					<Fragment key={g}>
						<span aria-hidden className="my-2 h-px w-7 shrink-0 bg-border" />
						{item}
					</Fragment>
				) : (
					item
				);
			})}
		</nav>
	);
}
