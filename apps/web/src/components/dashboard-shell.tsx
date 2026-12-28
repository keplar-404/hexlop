"use client";

import { HOME } from "@repo/shared/paths";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { usePanelRef } from "react-resizable-panels";
import { RightPanel } from "@/components/right-panel";
import {
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
} from "@/components/ui/resizable";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { CallButton } from "@/features/call/button";
import { useIsMobile } from "@/hooks/use-mobile";
import {
	openPanelTab,
	useComputerBusy,
	usePickedRoutine,
	useRunChat,
	useViewFile,
} from "@/lib/chat-ui";
import { cn } from "@/lib/utils";
import { usePanelDrag } from "./panel-drag";
import { PanelSheet } from "./panel-sheet";
import { PanelToggle, usePanelKeys } from "./panel-toggle";

// Right panel only collapses, so the chat's eve stream never remounts.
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
	// The empty home (also behind Settings opened by its address): no right panel and no button for it.
	const path = usePathname();
	const home = path === HOME || path.startsWith(`${HOME}/settings`);
	useEffect(() => {
		if (!home) return;
		panel.current?.collapse();
		setOpen(false);
		setMobileOpen(false);
	}, [home, panel]);
	const shown = isMobile ? mobileOpen : open;
	const { dragging, draggingRef, start } = usePanelDrag(panel, setWidth);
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
	usePanelKeys({ toggle, shown, home });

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
							<SidebarTrigger className="mr-auto -ml-1" />
							<CallButton />
							{!home && <PanelToggle shown={shown} onClick={toggle} />}
						</header>
						<div className="min-h-0 flex-1">{children}</div>
					</div>
				</ResizablePanel>
				<ResizableHandle
					className={open && !isMobile ? undefined : "hidden"}
					onPointerDown={start}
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
				<PanelSheet open={mobileOpen} onOpenChange={setMobileOpen} />
			)}
		</>
	);
}
