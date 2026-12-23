"use client";

import { useEffect, useState } from "react";
import type { Section } from "@/components/settings/sections";
import { OPEN_SETTINGS, takePendingSettings } from "@/features/credits/usage";

// The settings dialog's open state and section; other screens open it with the OPEN_SETTINGS event.
export function useSettingsOpener() {
	const [open, setOpen] = useState(false);
	const [start, setStart] = useState<Section>("account");
	const openSettings = (s: Section) => () => {
		setStart(s);
		setOpen(true);
	};
	useEffect(() => {
		const on = (e: Event) => {
			e.preventDefault(); // handled: openSettings needn't open the phone sidebar
			setStart((e as CustomEvent<Section>).detail);
			setOpen(true);
		};
		const pending = takePendingSettings();
		if (pending) {
			setStart(pending as Section);
			setOpen(true);
		}
		window.addEventListener(OPEN_SETTINGS, on);
		return () => window.removeEventListener(OPEN_SETTINGS, on);
	}, []);
	return { open, setOpen, start, openSettings };
}
