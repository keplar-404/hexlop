"use client";
import {
	ClockIcon,
	CompassIcon,
	FileIcon,
	FolderIcon,
	HistoryIcon,
	MonitorIcon,
	SquareTerminalIcon,
	WaypointsIcon,
	XIcon,
} from "lucide-react";
import { TabsTrigger } from "@/components/ui/tabs";
import { closePanelTab, movePanelTab, useOpenFiles } from "@/lib/chat-ui";
import { cn } from "@/lib/utils";

export const TOOLS = {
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
	graph: {
		label: "Graph",
		hint: "How the people and topics in your uploaded files connect",
		Icon: WaypointsIcon,
		shortcut: "Ctrl Alt G",
	},
} as const;

const TAB = {
	start: { label: "Start", Icon: CompassIcon },
	...TOOLS,
	routine: { label: "Edit routine", Icon: ClockIcon },
	run: { label: "Run", Icon: HistoryIcon },
};

// One tab in the right panel's strip: drag to reorder, middle-click or x closes.
export function PanelTab({
	id,
	over,
	setOver,
}: {
	id: string;
	over?: string;
	setOver: (id: string | undefined) => void;
}) {
	const openFiles = useOpenFiles();
	const { label, Icon } = openFiles[id]
		? { label: openFiles[id].name, Icon: FileIcon }
		: TAB[id as keyof typeof TAB];
	return (
		<span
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
}
