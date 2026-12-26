"use client";

import { useEffect } from "react";
import { useSidebar } from "@/components/ui/sidebar";
import { openSettings } from "@/features/credits/usage";
import type { Section } from "./sections";
import { useSlackReturn } from "./slack-return";

export function OpenSettings({ section }: { section: Section }) {
	const { isMobile, setOpenMobile } = useSidebar();
	useSlackReturn();
	// A phone's first render is the desktop one, and switching drops the dialog opened there: open it
	// again, with the sidebar it lives in.
	useEffect(() => {
		openSettings(section);
		if (isMobile) setOpenMobile(true);
	}, [section, isMobile, setOpenMobile]);
	return null;
}
