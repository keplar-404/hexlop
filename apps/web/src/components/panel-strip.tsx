"use client";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { TabsList } from "@/components/ui/tabs";
import {
	setPanelTab,
	useOpenFiles,
	usePanelTab,
	usePanelTabs,
} from "@/lib/chat-ui";
import { PanelTab } from "./panel-tab";

// The right panel's header: + (Start) and a browser-like tab strip that scrolls sideways.
export function PanelTabStrip() {
	const tabs = usePanelTabs();
	const openFiles = useOpenFiles();
	const active = usePanelTab();
	const strip = useRef<HTMLDivElement>(null);
	const [over, setOver] = useState<string>();
	// Arrows show only where there are hidden tabs.
	const [edge, setEdge] = useState({ l: false, r: false });
	const measure = () => {
		const l = strip.current;
		if (!l) return;
		const e = {
			l: l.scrollLeft > 1,
			r: l.scrollLeft + l.clientWidth < l.scrollWidth - 2,
		};
		setEdge((p) => (p.l === e.l && p.r === e.r ? p : e));
	};
	const slide = (dir: number) =>
		strip.current?.scrollBy({ left: dir * 160, behavior: "smooth" });
	// biome-ignore lint/correctness/useExhaustiveDependencies: re-measure when tabs change
	useEffect(() => {
		const l = strip.current;
		if (!l) return;
		measure();
		const ro = new ResizeObserver(measure);
		ro.observe(l);
		return () => ro.disconnect();
	}, [tabs, openFiles]);
	// The active tab scrolls into view, like a browser's tab strip (only the strip scrolls, not the page).
	// biome-ignore lint/correctness/useExhaustiveDependencies: also when tabs open or close
	useEffect(() => {
		// After the tabs' 150ms width transition, so the strip's final width is known.
		const t = setTimeout(() => {
			const list = strip.current;
			const tab = list?.querySelector<HTMLElement>(
				`[data-tab="${CSS.escape(active)}"]`,
			)?.parentElement;
			if (!list || !tab) return;
			// 40px: room for the edge arrows; near an end, go all the way so that arrow hides.
			const left = tab.offsetLeft - list.offsetLeft;
			const max = list.scrollWidth - list.clientWidth;
			let to = list.scrollLeft;
			if (left - 40 < to) to = left - 40;
			else if (left + tab.offsetWidth + 40 > to + list.clientWidth)
				to = left + tab.offsetWidth + 40 - list.clientWidth;
			list.scrollLeft = to < 40 ? 0 : to > max - 40 ? max : to;
		}, 200);
		return () => clearTimeout(t);
	}, [active, tabs]);
	return (
		<div className="flex h-16 shrink-0 items-center gap-2 border-b pr-3 pl-2 group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
			{/* Browser-like tabs in one track: scrolls sideways (wheel or arrows), drag to reorder,
		    middle-click or x closes. Start has no tab; + opens it. */}
			<Button
				size="icon"
				variant="outline"
				className="size-10 shrink-0 rounded-md aria-pressed:bg-accent"
				aria-label="New tab"
				aria-pressed={active === "start"}
				onClick={() => setPanelTab("start")}
			>
				<PlusIcon />
			</Button>
			<div className="relative flex min-w-0 flex-1 rounded-lg border bg-muted/40 p-1">
				<TabsList
					ref={strip}
					onScroll={measure}
					onWheel={(e) => {
						if (e.deltaY) e.currentTarget.scrollLeft += e.deltaY;
					}}
					className="h-8! w-full min-w-0 justify-start gap-1 overflow-x-auto bg-transparent! p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
				>
					{/* Start has no tab: + opens it. */}
					{tabs
						.filter((t) => t !== "start")
						.map((id) => (
							<PanelTab key={id} id={id} over={over} setOver={setOver} />
						))}
				</TabsList>
				{edge.l && (
					<button
						type="button"
						aria-label="Scroll tabs left"
						onClick={() => slide(-1)}
						className="absolute inset-y-0 left-0 flex w-12 items-center rounded-l-lg bg-linear-to-r from-[color-mix(in_oklab,var(--foreground)_2%,var(--sidebar))] from-45% to-transparent pl-1.5 text-muted-foreground transition-colors hover:bg-transparent hover:text-foreground"
					>
						<ChevronLeftIcon className="size-4" />
					</button>
				)}
				{edge.r && (
					<button
						type="button"
						aria-label="Scroll tabs right"
						onClick={() => slide(1)}
						className="absolute inset-y-0 right-0 flex w-12 items-center justify-end rounded-r-lg bg-linear-to-l from-[color-mix(in_oklab,var(--foreground)_2%,var(--sidebar))] from-45% to-transparent pr-1.5 text-muted-foreground transition-colors hover:bg-transparent hover:text-foreground"
					>
						<ChevronRightIcon className="size-4" />
					</button>
				)}
			</div>
		</div>
	);
}
