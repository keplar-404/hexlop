"use client";

import { typeOf } from "@repo/shared/files";
import {
	ChevronLeftIcon,
	ChevronRightIcon,
	ClockIcon,
	CompassIcon,
	FileIcon,
	FolderIcon,
	HistoryIcon,
	LoaderCircleIcon,
	MonitorIcon,
	PlusIcon,
	SquareTerminalIcon,
	XIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FileCard } from "@/components/chat/file-card";
import { ComputerPanel } from "@/components/computer-panel";
import { Button } from "@/components/ui/button";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@/components/ui/empty";
import { Glide, glideSurface } from "@/components/ui/glide";
import { Kbd } from "@/components/ui/kbd";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AgentRoutines, RunPanel } from "@/features/routines/agent-routines";
import {
	RoutineEditPanel,
	RoutineStartCard,
} from "@/features/routines/edit-panel";
import { API_URL, api } from "@/lib/api";
import { getToken } from "@/lib/auth-client";
import {
	closePanelTab,
	movePanelTab,
	openPanelTab,
	setPanelTab,
	useChatId,
	useOpenFiles,
	usePanelTab,
	usePanelTabs,
} from "@/lib/chat-ui";
import { cn } from "@/lib/utils";

const TOOLS = {
	computer: {
		label: "Computer",
		hint: "Watch or drive your desktop",
		Icon: MonitorIcon,
		shortcut: "Ctrl Alt D",
	},
	files: {
		label: "Files",
		hint: "Everything uploaded or made in this chat",
		Icon: FolderIcon,
		shortcut: "Ctrl Alt F",
	},
	terminal: {
		label: "Terminal",
		hint: "Run commands on your computer",
		Icon: SquareTerminalIcon,
		shortcut: "Ctrl ~",
	},
	routines: {
		label: "Routines",
		hint: "This agent's routines, their runs and what needs you",
		Icon: ClockIcon,
		shortcut: "Ctrl Alt R",
	},
} as const;
type Tool = keyof typeof TOOLS;

const TAB = {
	start: { label: "Start", Icon: CompassIcon },
	...TOOLS,
	routine: { label: "Edit routine", Icon: ClockIcon },
	run: { label: "Run", Icon: HistoryIcon },
};
const FileViewer = dynamic(() => import("@/components/file-viewer"), {
	ssr: false,
});

// Inactive tabs unmount, so streams connect only while shown.
export function RightPanel() {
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
		<Tabs
			value={usePanelTab()}
			onValueChange={(v) => setPanelTab(String(v))}
			className="h-full gap-0"
		>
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
							.map((id) => {
								const { label, Icon } = openFiles[id]
									? { label: openFiles[id].name, Icon: FileIcon }
									: TAB[id as keyof typeof TAB];
								return (
									<span
										key={id}
										title={label}
										className={cn(
											"group/tab flex h-8 shrink-0 items-center rounded-md text-muted-foreground transition-colors hover:text-foreground has-data-active:bg-background has-data-active:text-foreground has-data-active:shadow-sm has-data-active:ring-1 has-data-active:ring-border",
											over === id && "shadow-[inset_2px_0_0_var(--primary)]",
										)}
									>
										<TabsTrigger
											value={id}
											data-tab={id}
											draggable
											onDragStart={(e) => e.dataTransfer.setData("tab", id)}
											onDragOver={(e) => {
												e.preventDefault();
												setOver(id);
											}}
											onDragLeave={() => setOver(undefined)}
											onDragEnd={() => setOver(undefined)}
											onDrop={(e) => {
												setOver(undefined);
												const from = e.dataTransfer.getData("tab");
												if (from && from !== id) movePanelTab(from, id);
											}}
											onAuxClick={(e) => {
												if (e.button === 1) closePanelTab(id);
											}}
											className="h-full flex-initial border-0 bg-transparent! px-2 text-inherit! shadow-none! after:hidden data-active:[&_svg]:text-primary"
										>
											<Icon aria-hidden />
											<span className="max-w-28 truncate">{label}</span>
										</TabsTrigger>
										<button
											type="button"
											aria-label={`Close ${label}`}
											onClick={() => closePanelTab(id)}
											className="-ml-0.5 mr-1.5 rounded p-0.5 text-muted-foreground opacity-0 transition-opacity group-hover/tab:opacity-100 group-has-data-active/tab:opacity-100 hover:bg-accent hover:text-foreground focus-visible:opacity-100"
										>
											<XIcon className="size-3" />
										</button>
									</span>
								);
							})}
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
			<TabsContent
				value="start"
				className="flex min-h-0 flex-col overflow-y-auto scrollbar-thin scrollbar-gutter-stable overscroll-contain [scrollbar-width:auto]!"
			>
				<div className="m-auto flex w-full max-w-md flex-col items-center gap-3 px-4 py-8">
					<Glide items="[data-glide-item]" className="rounded-xl" />
					<CompassIcon
						className="mb-6 size-12 text-muted-foreground/50"
						aria-hidden
					/>
					{Object.entries(TOOLS).map(
						([id, { label, hint, Icon, shortcut }]) => (
							<button
								key={id}
								type="button"
								data-glide-item
								onClick={() => openPanelTab(id)}
								className={`flex w-full items-center gap-4 rounded-xl border px-5 py-4 text-left text-card-foreground hover:opacity-100 ${glideSurface}`}
							>
								<span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
									<Icon className="size-4" aria-hidden />
								</span>
								<span className="min-w-0 flex-1">
									<span className="block font-medium">{label}</span>
									<span className="block text-xs text-muted-foreground">
										{hint}
									</span>
								</span>
								{shortcut && <Kbd className="font-mono">{shortcut}</Kbd>}
							</button>
						),
					)}
					<RoutineStartCard />
				</div>
			</TabsContent>
			{/* Kept mounted: a tab switch must not drop the live stream. */}
			<TabsContent value="computer" keepMounted className="min-h-0 min-w-0">
				<ComputerPanel />
			</TabsContent>
			<TabsContent
				value="files"
				className="min-h-0 overflow-y-auto p-3 scrollbar-thin scrollbar-gutter-stable overscroll-contain [scrollbar-width:auto]!"
			>
				<Files />
			</TabsContent>
			{/* Kept while its tab is open, so switching tabs keeps the shell; closing the tab ends it. */}
			{tabs.includes("terminal") && (
				<TabsContent
					value="terminal"
					keepMounted
					className="min-h-0 min-w-0 overflow-hidden"
				>
					<Terminal />
				</TabsContent>
			)}
			<TabsContent
				value="routines"
				// overflow-x hidden: the edit view slides in from the right edge without a scrollbar.
				className="max-h-[calc(100svh-7rem)] min-h-0 min-w-0 overflow-x-hidden overflow-y-auto md:max-h-[calc(100svh-4rem)] scrollbar-thin scrollbar-gutter-stable overscroll-contain [scrollbar-width:auto]!"
			>
				<AgentRoutines />
			</TabsContent>
			<TabsContent value="run" className="flex min-h-0 min-w-0 flex-col">
				<RunPanel />
			</TabsContent>
			<TabsContent
				value="routine"
				// Capped to the screen so this tab scrolls itself.
				className="max-h-[calc(100svh-7rem)] min-h-0 min-w-0 overflow-x-hidden overflow-y-auto md:max-h-[calc(100svh-4rem)] scrollbar-thin scrollbar-gutter-stable overscroll-contain [scrollbar-width:auto]!"
			>
				<RoutineEditPanel />
			</TabsContent>
			{Object.entries(openFiles).map(([id, file]) => (
				<TabsContent
					key={id}
					value={id}
					className="flex min-h-0 overflow-auto scrollbar-thin scrollbar-gutter-stable overscroll-contain [scrollbar-width:auto]!"
				>
					<FileViewer file={file} />
				</TabsContent>
			))}
		</Tabs>
	);
}

type File = { key: string; name: string; size: number; at: string };

const FRESH_MS = 60_000;
const lists = new Map<string, { files: File[]; at: number }>();

function Files() {
	const chatId = useChatId();
	const [files, setFiles] = useState<File[]>();
	useEffect(() => {
		if (!chatId) return;
		const hit = lists.get(chatId);
		setFiles(hit?.files);
		if (hit && Date.now() - hit.at < FRESH_MS) return;
		api.api.files.list
			.$get({ query: { chatId } })
			.then((r) => (r.ok ? r.json() : Promise.reject()))
			.then((d) => {
				lists.set(chatId, { files: d.files, at: Date.now() });
				setFiles(d.files);
			})
			.catch(() => toast.error("Could not load files."));
	}, [chatId]);

	async function remove(key: string) {
		const r = await api.api.files.$delete({ query: { key } });
		if (!r.ok) return toast.error("Could not delete the file.");
		const left = files?.filter((x) => x.key !== key) ?? [];
		if (chatId) lists.set(chatId, { files: left, at: Date.now() });
		setFiles(left);
	}

	if (!chatId || files?.length === 0)
		return (
			<Empty className="h-full">
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<FolderIcon />
					</EmptyMedia>
					<EmptyTitle>No files yet</EmptyTitle>
					<EmptyDescription>
						Files you attach and files the agent shares in this chat show here.
					</EmptyDescription>
				</EmptyHeader>
			</Empty>
		);
	return (
		<div className="flex flex-col gap-2">
			{files?.map((f) => (
				<FileCard
					key={f.key}
					file={{ ...f, type: typeOf(f.name) }}
					onDelete={() => void remove(f.key)}
				/>
			))}
		</div>
	);
}

// Loaded in the effect: xterm needs the DOM, so it can't run on the server.
// shortcut: size fixed at connect, send pty resizes if needed.
function Terminal() {
	const ref = useRef<HTMLDivElement>(null);
	// Connecting until the shell sends its first output (the prompt).
	const [ready, setReady] = useState(false);
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		let ws: WebSocket | undefined;
		let term: import("@xterm/xterm").Terminal | undefined;
		let gone = false;
		void (async () => {
			const [{ Terminal: Xterm }, { FitAddon }, { AttachAddon }] =
				await Promise.all([
					import("@xterm/xterm"),
					import("@xterm/addon-fit"),
					import("@xterm/addon-attach"),
					import("@xterm/xterm/css/xterm.css"),
				]);
			if (gone) return;
			const css = getComputedStyle(el);
			term = new Xterm({
				cursorBlink: true,
				fontSize: 12,
				theme: { background: css.backgroundColor, foreground: css.color },
			});
			const fit = new FitAddon();
			term.loadAddon(fit);
			term.open(el);
			fit.fit();
			const t = term;
			ws = new WebSocket(`${API_URL.replace(/^http/, "ws")}/api/terminal`);
			ws.binaryType = "arraybuffer";
			ws.addEventListener("message", () => setReady(true), { once: true });
			ws.onopen = async () => {
				ws?.send(
					JSON.stringify({
						token: await getToken(),
						cols: t.cols,
						rows: t.rows,
					}),
				);
				if (ws) t.loadAddon(new AttachAddon(ws));
			};
			ws.onclose = () => {
				setReady(true);
				t.write("\r\n[disconnected: reopen the tab to reconnect]\r\n");
			};
		})();
		return () => {
			gone = true;
			ws?.close();
			term?.dispose();
		};
	}, []);
	return (
		<div className="relative h-full">
			<div
				ref={ref}
				className="h-full bg-sidebar p-2 text-sidebar-foreground"
			/>
			{!ready && (
				<div
					role="status"
					className="absolute inset-0 flex items-center justify-center gap-2 bg-sidebar text-sm text-muted-foreground"
				>
					<LoaderCircleIcon className="size-4 animate-spin" aria-hidden />
					Terminal is connecting…
				</div>
			)}
		</div>
	);
}
