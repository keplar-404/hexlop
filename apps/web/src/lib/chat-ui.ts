import type { EveToolPart } from "eve/react";
import { create } from "zustand";

const useStore = create<{
	open: Record<string, boolean>;
	memoryBusy: boolean;
	computerBusy: boolean;
	computerSession: string | undefined;
	chatId: string | undefined;
	computerSteps: EveToolPart[];
	panelTab: string;
	panelTabs: string[];
	viewFile: ViewFile | undefined;
	openFiles: Record<string, ViewFile>;
	runChat: string | undefined;
	routine: string | undefined;
	search: string;
}>(() => ({
	open: {},
	memoryBusy: false,
	computerBusy: false,
	computerSession: undefined,
	chatId: undefined,
	computerSteps: [],
	panelTab: "computer",
	panelTabs: ["start", "computer"],
	viewFile: undefined,
	openFiles: {},
	runChat: undefined,
	routine: undefined,
	search: "",
}));

// The sidebar's search box: filters the loaded agents and groups in place (no request).
export const useSidebarSearch = () => useStore((s) => s.search);
export const setSidebarSearch = (search: string) =>
	useStore.setState({ search });
export const matchesSearch = (
	q: string,
	...texts: (string | null | undefined)[]
) => {
	const t = q.trim().toLowerCase();
	return !t || texts.some((x) => x?.toLowerCase().includes(t));
};

// A routine opened in the right panel's Routines tab (undefined: the agent's list).
export const usePickedRoutine = () => useStore((s) => s.routine);
export const pickRoutine = (routine: string | undefined) => {
	useStore.setState({ routine });
	if (routine) openPanelTab("routines");
};

// A routine run opened in the right panel's Run tab.
export const useRunChat = () => useStore((s) => s.runChat);
export const openRun = (runChat: string) => {
	useStore.setState({ runChat });
	openPanelTab("run");
};

export function useManualOpen(key: string) {
	const value = useStore((s) => s.open[key]);
	const set = (o: boolean) =>
		useStore.setState((s) => ({ open: { ...s.open, [key]: o } }));
	return [value, set] as const;
}

// Settings > Memory locks editing while memory tools run.
// shortcut: only sees this tab's chat; check on the server if users edit from many tabs.
export const useMemoryBusy = () => useStore((s) => s.memoryBusy);
export const setMemoryBusy = (memoryBusy: boolean) =>
	useStore.setState({ memoryBusy });

export const useComputerBusy = () => useStore((s) => s.computerBusy);
export const setComputerBusy = (computerBusy: boolean) =>
	useStore.setState({ computerBusy });

export const useComputerSession = () => useStore((s) => s.computerSession);
export const setComputerSession = (
	computerSession: string | undefined,
	chatId?: string,
) => useStore.setState({ computerSession, chatId });
export const useChatId = () => useStore((s) => s.chatId);

export const useComputerSteps = () => useStore((s) => s.computerSteps);
export const setComputerSteps = (computerSteps: EveToolPart[]) =>
	useStore.setState({ computerSteps });

export const usePanelTab = () => useStore((s) => s.panelTab);
export const usePanelTabs = () => useStore((s) => s.panelTabs);
export const setPanelTab = (panelTab: string) =>
	useStore.setState({ panelTab });
export const openPanelTab = (id: string) =>
	useStore.setState((s) => ({
		panelTab: id,
		panelTabs: s.panelTabs.includes(id) ? s.panelTabs : [...s.panelTabs, id],
	}));
export const closePanelTab = (id: string) =>
	useStore.setState((s) => {
		const left = s.panelTabs.filter((t) => t !== id);
		const panelTabs = left.length ? left : ["start"];
		// Like a browser: closing the active tab shows its right neighbour, else its left one.
		const at = s.panelTabs.indexOf(id);
		const panelTab =
			s.panelTab === id
				? panelTabs[Math.min(at, panelTabs.length - 1)]
				: s.panelTab;
		const { [id]: _closed, ...openFiles } = s.openFiles;
		return { panelTabs, panelTab, openFiles };
	});

// Drag to reorder: moves `id` to where `to` is.
export const movePanelTab = (id: string, to: string) =>
	useStore.setState((s) => {
		const tabs = s.panelTabs.filter((t) => t !== id);
		const i = tabs.indexOf(to);
		if (i < 0 || !s.panelTabs.includes(id)) return s;
		const from = s.panelTabs.indexOf(id);
		tabs.splice(from <= s.panelTabs.indexOf(to) ? i + 1 : i, 0, id);
		return { panelTabs: tabs };
	});

export type ViewFile = { key: string; name: string; type?: string };
export const useViewFile = () => useStore((s) => s.viewFile);
export const useOpenFiles = () => useStore((s) => s.openFiles);
export const openFile = (viewFile: ViewFile) => {
	const id = `file:${viewFile.key}`;
	useStore.setState((s) => ({
		viewFile,
		openFiles: { ...s.openFiles, [id]: viewFile },
	}));
	openPanelTab(id);
};
