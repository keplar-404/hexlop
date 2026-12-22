"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { closePanelTab, openPanelTab } from "@/lib/chat-ui";
import { refreshRoutines } from "./data";

// `owner` stops an old run chat's late cleanup closing the new tab.
const useCurrentStore = create<{ id?: string; owner?: object }>(() => ({}));

export const useCurrent = () => useCurrentStore((s) => s.id);

// Inside an agent's Routines tab: the edit form shows this routine, in place.
export function editRoutine(id: string) {
	useCurrentStore.setState({ id, owner: {} });
	refreshRoutines(id);
}

export function useEditRoutine(routineId: string, enabled = true) {
	useEffect(() => {
		if (!enabled) return;
		const owner = {};
		useCurrentStore.setState({ id: routineId, owner });
		// A run may have just saved new steps: don't show the cached copy.
		refreshRoutines(routineId);
		openPanelTab("routine");
		return () => {
			if (useCurrentStore.getState().owner !== owner) return;
			useCurrentStore.setState({ id: undefined, owner: undefined });
			closePanelTab("routine");
		};
	}, [routineId, enabled]);
}
