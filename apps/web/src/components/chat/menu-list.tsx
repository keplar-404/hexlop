"use client";

import { cn } from "@/lib/utils";
import { useMenuNav } from "./menu-nav";
import { AppConnect, Heading } from "./menu-parts";
import type { Row } from "./prompt-sources";

export function MenuList({
	rows,
	nav,
	reset,
	search,
	status,
	onEnd,
	at,
	query,
}: {
	rows: Row[];
	nav: React.RefObject<(e: React.KeyboardEvent) => boolean>;
	reset: string;
	search: React.ReactNode;
	status?: string;
	onEnd: () => void;
	// The @ menu (apps), not the / menu (commands).
	at: boolean;
	query: string;
}) {
	const { refs, list, glide, active, hovered, glideTo } = useMenuNav({
		rows,
		nav,
		reset,
		onEnd,
	});

	return (
		<div
			ref={list}
			role="listbox"
			aria-label="Suggestions"
			data-slot="prompt-menu"
			onPointerLeave={() => {
				delete list.current?.dataset.input;
				hovered.current = undefined;
				glideTo(refs.current[active]);
			}}
			onScroll={(e) => {
				const el = e.currentTarget;
				if (el.scrollHeight - el.scrollTop - el.clientHeight < 80) onEnd();
			}}
			className="absolute inset-x-0 bottom-full z-20 mb-2 max-h-96 animate-[pop-in_180ms_cubic-bezier(0.23,1,0.32,1)_both] origin-bottom overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg"
		>
			{rows.map((r, i) => {
				const heading = r.section !== rows[i - 1]?.section;
				return (
					<div key={r.key}>
						{heading && (
							<div className={cn(i > 0 && "mt-1 border-t pt-1")}>
								<Heading>{r.section}</Heading>
								{r.section === "Apps" && search}
							</div>
						)}
						<button
							type="button"
							role="option"
							data-slot="prompt-menu-item"
							aria-selected={i === active}
							ref={(el) => {
								refs.current[i] = el;
							}}
							// Keep the textarea focused.
							onMouseDown={(e) => e.preventDefault()}
							onPointerMove={(e) => {
								if (hovered.current === i) return;
								hovered.current = i;
								if (list.current) list.current.dataset.input = "mouse";
								glideTo(e.currentTarget);
							}}
							onClick={r.run}
							className="relative z-10 flex h-9 w-full items-center gap-2.5 rounded-md px-2 text-left [&_svg]:size-4"
						>
							<span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground">
								{r.icon}
							</span>
							<span className="shrink-0 text-sm font-medium">{r.name}</span>
							<span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
								{r.desc}
							</span>
							{r.app && <AppConnect app={r.app} />}
						</button>
					</div>
				);
			})}
			<span
				ref={glide}
				aria-hidden
				className="pointer-events-none absolute inset-x-1 top-0 rounded-md bg-accent opacity-0 transition-[transform,height,opacity] duration-[220ms,220ms,150ms] ease-[cubic-bezier(0.23,1,0.32,1)] will-change-transform"
			/>
			{search && !rows.some((r) => r.section === "Apps") && (
				<div className={cn(rows.length > 0 && "mt-1 border-t pt-1")}>
					<Heading>Apps</Heading>
					{search}
				</div>
			)}
			{status && (
				<p
					className={cn(
						"flex h-9 items-center px-2 text-xs text-muted-foreground",
						status === "Searching…" && "shimmer",
					)}
				>
					{status}
				</p>
			)}
			{!search && rows.length === 0 && (
				<p className="flex h-9 items-center px-2 text-xs text-muted-foreground">
					No matches for “{query}”
				</p>
			)}
			<p className="mt-1 border-t px-2 pt-1.5 pb-1 text-[11px] text-muted-foreground">
				{at
					? "Connected apps first. Search to find any other app"
					: "Type to search commands"}
			</p>
		</div>
	);
}
