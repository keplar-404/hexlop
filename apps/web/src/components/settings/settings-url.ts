import { HOME, settingsPath } from "@repo/shared/paths";
import { useEffect } from "react";
import { setUrl } from "@/lib/set-url";
import type { Section } from "./sections";

// While Settings is open the address is its own, so it can be reloaded or shared; closing puts the
// chat's address back. Only the address changes: the open chat stays mounted and keeps streaming.
// ponytail: the browser's Back button leaves the page instead of closing Settings.
export function useSettingsUrl(open: boolean, section: Section) {
	useEffect(() => {
		if (!open) return;
		const { pathname, search } = window.location;
		const direct = pathname.startsWith(`${HOME}/settings`);
		return () => setUrl(direct ? HOME : pathname + search);
	}, [open]);
	useEffect(() => {
		if (open) setUrl(settingsPath(section));
	}, [open, section]);
}
