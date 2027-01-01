"use client";
import dynamic from "next/dynamic";
import { ComputerPanel } from "@/components/computer-panel";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { GraphDialog } from "@/features/library/graph-dialog";
import { GraphView } from "@/features/library/graph-view";
import { AgentRoutines, RunPanel } from "@/features/routines/agent-routines";
import { RoutineEditPanel } from "@/features/routines/edit-panel";
import {
	setPanelTab,
	useOpenFiles,
	usePanelTab,
	usePanelTabs,
} from "@/lib/chat-ui";
import { Files } from "./panel-files";
import { PanelStart } from "./panel-start";
import { PanelTabStrip } from "./panel-strip";
import { Terminal } from "./panel-terminal";

const FileViewer = dynamic(() => import("@/components/file-viewer"), {
	ssr: false,
});

// Inactive tabs unmount, so streams connect only while shown.
export function RightPanel() {
	const tabs = usePanelTabs();
	const openFiles = useOpenFiles();

	return (
		<Tabs
			value={usePanelTab()}
			onValueChange={(v) => setPanelTab(String(v))}
			className="h-full gap-0"
		>
			<PanelTabStrip />
			<TabsContent
				value="start"
				className="flex min-h-0 flex-col overflow-y-auto scrollbar-thin scrollbar-gutter-stable overscroll-contain [scrollbar-width:auto]!"
			>
				<PanelStart />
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
			<TabsContent value="graph" className="min-h-0">
				<GraphView action={<GraphDialog label="Full screen" />} />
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
