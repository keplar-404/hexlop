"use client";

import { HOME, LIBRARY } from "@repo/shared/paths";
import { PanelRightIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { openPanelTab } from "@/lib/chat-ui";

// The empty home (also behind Settings opened by its address) and an uploaded file's page: no right panel, no button for it.
export const noPanel = (path: string) =>
	path === HOME ||
	path.startsWith(`${HOME}/settings`) ||
	path.startsWith(LIBRARY);

// Ctrl+Alt + D/F/R/G open Computer, Files, Routines, Graph (by physical key: Option changes e.key on a Mac).
const TOOL_KEYS: Record<string, string> = {
	KeyD: "computer",
	KeyF: "files",
	KeyR: "routines",
	KeyG: "graph",
};

// Ctrl+Alt (⌃⌥ on a Mac) + B toggles the panel; + D/F/R/G and Ctrl+` open a tool in it. Browsers and
// operating systems leave Ctrl+Alt+letter/digit alone, unlike Ctrl+D/P/O. Here, not in the
// panel, so it works while the panel is closed.
export function usePanelKeys(state: {
	toggle: () => void;
	shown: boolean;
	home: boolean;
}) {
	const keys = useRef(state);
	keys.current = state;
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
}

// The header button that opens and closes the right panel.
export function PanelToggle({
	shown,
	onClick,
}: {
	shown: boolean;
	onClick: () => void;
}) {
	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						variant="ghost"
						size="icon-sm"
						className="-mr-1"
						aria-label={shown ? "Close panel" : "Open panel"}
						aria-pressed={shown}
						onClick={onClick}
					/>
				}
			>
				<PanelRightIcon />
			</TooltipTrigger>
			<TooltipContent>
				{shown ? "Close panel" : "Open panel"} · Ctrl Alt B
			</TooltipContent>
		</Tooltip>
	);
}
