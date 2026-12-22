"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Row } from "./prompt-sources";

export function MenuList({
	rows,
	nav,
	reset,
	search,
	status,
	onEnd,
	footer,
	query,
}: {
	rows: Row[];
	nav: React.RefObject<(e: React.KeyboardEvent) => boolean>;
	reset: string;
	search: React.ReactNode;
	status?: string;
	onEnd: () => void;
	footer: string;
	query: string;
}) {
	const refs = useRef<(HTMLButtonElement | null)[]>([]);
	const list = useRef<HTMLDivElement>(null);
	const glide = useRef<HTMLSpanElement>(null);
	const [active, setActive] = useState(0);
	const hovered = useRef<number>(undefined);
	const glideTo = (el?: HTMLElement | null) => {
		const g = glide.current;
		if (!g) return;
		g.style.opacity = el ? "1" : "0";
		if (el) {
			g.style.height = `${el.offsetHeight}px`;
			g.style.transform = `translateY(${el.offsetTop}px)`;
		}
	};
	// biome-ignore lint/correctness/useExhaustiveDependencies: back to the first row when the list changes
	useEffect(() => setActive(0), [reset]);
	useLayoutEffect(() => {
		nav.current = (e) => {
			const mouse = list.current?.dataset.input === "mouse";
			const at = mouse ? (hovered.current ?? active) : active;
			if (e.key === "ArrowDown" || e.key === "ArrowUp") {
				delete list.current?.dataset.input;
				hovered.current = undefined;
				setActive(
					(at + (e.key === "ArrowDown" ? 1 : rows.length - 1)) % rows.length,
				);
				return true;
			}
			if ((e.key === "Enter" && !e.shiftKey) || e.key === "Tab") {
				rows[at]?.run();
				return true;
			}
			return false;
		};
	});

	// biome-ignore lint/correctness/useExhaustiveDependencies: re-place when the rows change (apps load in)
	useLayoutEffect(() => {
		const el = refs.current[active];
		(active === 0 ? el?.parentElement : el)?.scrollIntoView({
			block: "nearest",
		});
		if (list.current?.dataset.input !== "mouse") glideTo(el);
	}, [active, rows.length]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: onEnd is new each render
	useEffect(() => {
		if (active >= rows.length - 3 && rows.length > 0) onEnd();
	}, [active, rows.length]);
	const [connecting, setConnecting] = useState<string>();

	async function connect(slug: string) {
		setConnecting(slug);
		const res = await api.api.me.apps[":slug"].connect
			.$post({ param: { slug }, json: { returnTo: window.location.pathname } })
			.catch(() => undefined);
		const url = res?.ok ? (await res.json()).url : null;
		if (url) window.location.href = url;
		else setConnecting(undefined);
	}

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
								<p className="px-2 pt-1 pb-1.5 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
									{r.section}
								</p>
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
							{r.app &&
								(r.app.connected ? (
									<span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
										<span className="size-1.5 rounded-full bg-current" />
										Connected
									</span>
								) : (
									// biome-ignore lint/a11y/useSemanticElements: a <button> can't sit inside the row's <button>
									<span
										role="button"
										tabIndex={-1}
										onClick={(e) => {
											e.stopPropagation();
											if (r.app) void connect(r.app.slug);
										}}
										onKeyDown={() => {}}
										className={cn(
											"shrink-0 text-xs font-medium text-primary hover:underline",
											connecting === r.app.slug && "opacity-50",
										)}
									>
										{connecting === r.app.slug ? "Connecting…" : "Connect"}
									</span>
								))}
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
					<p className="px-2 pt-1 pb-1.5 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
						Apps
					</p>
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
				{footer}
			</p>
		</div>
	);
}
