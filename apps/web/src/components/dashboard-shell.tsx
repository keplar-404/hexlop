"use client";

import { PanelRightIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { usePanelRef } from "react-resizable-panels";
import { RightPanel } from "@/components/right-panel";
import { Button } from "@/components/ui/button";
import { ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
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

// Right panel only collapses, so the chat's eve stream never remounts.
export function DashboardShell({ children }: { children: React.ReactNode }) {
	const panel = usePanelRef();
	const [open, setOpen] = useState(false);
	const [opened, setOpened] = useState(false);
	if (open && !opened) setOpened(true);
	const isMobile = useIsMobile(1280); // below laptop width there is no room for three columns: use the sheet
	const [mobileOpen, setMobileOpen] = useState(false);
	useEffect(() => {
		if (isMobile) panel.current?.collapse();
	}, [isMobile, panel]);
	const computerBusy = useComputerBusy();
	useEffect(() => {
		if (computerBusy) openPanelTab("computer");
		if (computerBusy && !isMobile && panel.current?.isCollapsed())
			panel.current.resize("30%");
	}, [computerBusy, isMobile, panel]);
	const viewFile = useViewFile();
	const runChat = useRunChat();
	const pickedRoutine = usePickedRoutine();
	const reveal = () => {
		if (isMobile) return setMobileOpen(true);
		if (panel.current?.isCollapsed()) panel.current.resize("30%");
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
	const toggle = () => {
		if (isMobile) return setMobileOpen((o) => !o);
		// onResize can miss these, so the open state is set here too.
		if (panel.current?.isCollapsed()) {
			panel.current.expand();
			return setOpen(true);
		}
		panel.current?.collapse();
		setOpen(false);
	};

	return (
		<>
			{/* Exactly the screen's height: a tall tab (terminal rows, a run's chat) can't make the page scroll. */}
			<ResizablePanelGroup
				orientation="horizontal"
				// Panels animate their width like the left sidebar (200ms linear); there is no drag handle.
				className="@container/panels h-svh max-h-svh min-h-0 flex-1 *:data-panel:transition-[flex-grow] *:data-panel:duration-200 *:data-panel:ease-linear"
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
										{shown ? "Close panel" : "Open panel"}
									</TooltipContent>
								</Tooltip>
							)}
						</header>
						<div className="min-h-0 flex-1">{children}</div>
					</div>
				</ResizablePanel>
				<ResizablePanel
					id="right"
					panelRef={panel}
					collapsible
					collapsedSize="0%"
					defaultSize="0%"
					minSize="30%" // fixed width: min = max, no handle
					maxSize="30%"
					onResize={(size) => setOpen(size.asPercentage > 0)}
				>
					<aside
						aria-label="Side panel"
						className="h-full overflow-hidden border-l bg-sidebar text-sidebar-foreground"
					>
						{/* Always the open width (30% of the group, less the 1px border): the edge slides over it instead of
						    squeezing it, so nothing reflows while the panel opens or closes. */}
						<div className="h-full w-[calc(30cqw-1px)]">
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
