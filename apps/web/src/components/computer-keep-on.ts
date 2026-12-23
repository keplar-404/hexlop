import { useEffect } from "react";
import { api } from "@/lib/api";

const MAX_MINUTES = 60;

// While you drive the computer yourself, it stays on: opening it again each minute pays for and
// resets its 5-minute timer. Only while this window has the focus (the live view inside counts).
// ponytail: mouse and keys inside the live view can't be seen from here, so it ends after an hour.
export function useKeepOn(control: boolean) {
	useEffect(() => {
		if (!control) return;
		let left = MAX_MINUTES;
		const t = setInterval(() => {
			if (left-- <= 0) return clearInterval(t);
			if (document.hasFocus())
				void api.api.me.computer.$get({ query: {} }).catch(() => {});
		}, 60_000);
		return () => clearInterval(t);
	}, [control]);
}
