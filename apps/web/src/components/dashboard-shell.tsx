"use client";

import { PanelRightIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { usePanelRef } from "react-resizable-panels";
import { RightPanel } from "@/components/right-panel";
import { Button } from "@/components/ui/button";
import {
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { useIsMobile } from "@/hooks/use-mobile";
import {
	openPanelTab,
	useComputerBusy,
	usePickedRoutine,
	useRunChat,
	useViewFile,
} from "@/lib/chat-ui";
import { cn } from "@/lib/utils";

// Right panel only collapses, so the chat's eve stream never remounts.
// Ctrl+Alt + D/F/R open Computer, Files, Routines (by physical key: Option changes e.key on a Mac).
const TOOL_KEYS: Record<string, string> = {
	KeyD: "computer",
	KeyF: "files",
	KeyR: "routines",
};

export function DashboardShell({ children }: { children: React.ReactNode }) {
	const panel = usePanelRef();
	const [open, setOpen] = useState(false);
	const [opened, setOpened] = useState(false);
	if (open && !opened) setOpened(true);
	const isMobile = useIsMobile(1280); // below laptop width there is no room for three columns: use the sheet
	const [mobileOpen, setMobileOpen] = useState(false);
	// The open width (% of the group), kept while it closes so the content doesn't squeeze.
	const [width, setWidth] = useState(30);
	useEffect(() => {
		if (isMobile) panel.current?.collapse();
	}, [isMobile, panel]);
	const computerBusy = useComputerBusy();
	useEffect(() => {
		if (computerBusy) openPanelTab("computer");
		if (computerBusy && !isMobile && panel.current?.isCollapsed())
			panel.current.resize(`${width}%`);
	}, [computerBusy, isMobile, panel, width]);
	const viewFile = useViewFile();
	const runChat = useRunChat();
	const pickedRoutine = usePickedRoutine();
	const reveal = () => {
		if (isMobile) return setMobileOpen(true);
		if (panel.current?.isCollapsed()) panel.current.resize(`${width}%`);
		// onResize can miss a resize made right after load, leaving the panel empty.
		setOpen(true);
	};
	// A file, a routine run or a routine opened from the chat shows in the panel.
	// biome-ignore lint/correctness/useExhaustiveDependencies: reveal reads the same values
	useEffect(() => {
		if (viewFile || runChat || pickedRoutine) reveal();
	}, [viewFile, runChat, pickedRoutine, isMobile, panel]);
	// The empty home (/dashboard/chat): no right panel and no button for it.
	const home = usePathname() === "/dashboard/chat";
	useEffect(() => {
		if (!home) return;
		panel.current?.collapse();
		setOpen(false);
		setMobileOpen(false);
	}, [home, panel]);
	const shown = isMobile ? mobileOpen : open;
	// No width animation while dragging the handle: it would lag behind the pointer.
	const [dragging, setDragging] = useState(false);
	// A ref too: the panel library may keep an older onResize that sees stale state.
	const draggingRef = useRef(false);
	useEffect(() => {
		draggingRef.current = dragging;
		if (!dragging) return;
		const up = () => setDragging(false);
		window.addEventListener("pointerup", up);
		return () => window.removeEventListener("pointerup", up);
	}, [dragging]);
	// The handle can miss a drag's pointerdown, leaving `width` stale (content wider than the panel).
	// Every pointerup reads the panel's settled size, so the kept width always matches it.
	useEffect(() => {
		const up = () => {
			const s = panel.current?.getSize().asPercentage ?? 0;
			if (s > 0) setWidth(s);
		};
		window.addEventListener("pointerup", up);
		return () => window.removeEventListener("pointerup", up);
	}, [panel]);
	const toggle = () => {
		if (isMobile) return setMobileOpen((o) => !o);
		// onResize can miss these, so the open state is set here too.
		if (panel.current?.isCollapsed()) {
			panel.current.resize(`${width}%`);
			return setOpen(true);
		}
		panel.current?.collapse();
		setOpen(false);
	};
	// Ctrl+Alt (⌃⌥ on a Mac) + B toggles the panel; + D/F/R and Ctrl+` open a tool in it. Browsers and
	// operating systems leave Ctrl+Alt+letter/digit alone, unlike Ctrl+D/P/O. Here, not in the
	// panel, so it works while the panel is closed.
	const keys = useRef({ toggle, shown, home });
	keys.current = { toggle, shown, home };
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (!e.ctrlKey || e.metaKey || e.getModifierState("AltGraph")) return;
			const { toggle, shown, home } = keys.current;
			if (home) return;
			// Ctrl+` or Ctrl+~ (with Shift): Terminal, like VS Code. The rest need Alt too.
			const tool =
				e.code === "Backquote" && !e.altKey
					? "terminal"
					: e.altKey
						? TOOL_KEYS[e.code]
						: undefined;
			if (!tool && !(e.altKey && e.code === "KeyB")) return;
			e.preventDefault();
			if (tool) openPanelTab(tool);
			if (!tool || !shown) toggle();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, []);

	return (
		<>
			{/* Exactly the screen's height: a tall tab (terminal rows, a run's chat) can't make the page scroll. */}
			<ResizablePanelGroup
				orientation="horizontal"
				// Opening and closing animate the width like the left sidebar (200ms linear); dragging doesn't.
				className={cn(
					// The library marks the handle data-separator="active" for every drag, also one started in
					// its 10px grab zone outside the 1px handle (where onPointerDown never fires): no animation then.
					"@container/panels h-svh max-h-svh min-h-0 flex-1 has-data-[separator=active]:*:data-panel:transition-none",
					!dragging &&
						"*:data-panel:transition-[flex-grow] *:data-panel:duration-200 *:data-panel:ease-linear",
				)}
			>
				<ResizablePanel id="main" minSize="40%" className="min-w-0">
					<div className="flex h-full flex-col">
						<header className="flex h-16 shrink-0 items-center gap-2 px-4 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
							<SidebarTrigger className="-ml-1" />
							{!home && (
								<Tooltip>
									<TooltipTrigger
										render={
											<Button
												variant="ghost"
												size="icon-sm"
												className="ml-auto -mr-1"
												aria-label={shown ? "Close panel" : "Open panel"}
												aria-pressed={shown}
												onClick={toggle}
											/>
										}
									>
										<PanelRightIcon />
									</TooltipTrigger>
									<TooltipContent>
										{shown ? "Close panel" : "Open panel"} · Ctrl Alt B
									</TooltipContent>
								</Tooltip>
							)}
						</header>
						<div className="min-h-0 flex-1">{children}</div>
					</div>
				</ResizablePanel>
				<ResizableHandle
					className={open && !isMobile ? undefined : "hidden"}
					onPointerDown={() => {
						draggingRef.current = true;
						setDragging(true);
					}}
				/>
				<ResizablePanel
					id="right"
					panelRef={panel}
					collapsible
					collapsedSize="0%"
					defaultSize="0%"
					minSize="30%"
					maxSize="40%"
					onResize={(size) => {
						setOpen(size.asPercentage > 0);
						// Only a drag sets the width: opening and closing pass through every size on the way.
						if (draggingRef.current && size.asPercentage > 0)
							setWidth(size.asPercentage);
					}}
				>
					<aside
						aria-label="Side panel"
						className="h-full overflow-hidden border-l bg-sidebar text-sidebar-foreground"
					>
						{/* Always the open width (less the 1px border): the edge slides over it instead of
						    squeezing it, so nothing reflows while the panel opens or closes. */}
						<div
							className="h-full"
							// Fills the panel; while it closes, keeps the last width so it slides instead of squeezing.
							style={{ width: `max(100%, calc(${width}cqw - 1px))` }}
						>
							{/* Kept once opened: closing must not drop the computer stream. */}
							{(open || opened) && !isMobile && <RightPanel />}
						</div>
					</aside>
				</ResizablePanel>
			</ResizablePanelGroup>
			{isMobile && (
				<Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
					<SheetContent
						side="right"
						className="gap-0 bg-sidebar p-0 pt-12 data-[side=right]:w-full data-[side=right]:sm:max-w-none"
					>
						<SheetTitle className="sr-only">Side panel</SheetTitle>
						{mobileOpen && <RightPanel />}
					</SheetContent>
				</Sheet>
			)}
		</>
	);
}
