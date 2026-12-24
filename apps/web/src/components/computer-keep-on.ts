import { useEffect } from "react";
import { api } from "@/lib/api";

// While you drive the computer yourself, it stays on: each minute the server looks whether the mouse or
// keys were used on it, and only then pays for and resets its idle timer.
export function useKeepOn(control: boolean) {
	useEffect(() => {
		if (!control) return;
		const t = setInterval(() => {
			if (document.hasFocus())
				void api.api.me.computer.keep.$post().catch(() => {});
		}, 60_000);
		return () => clearInterval(t);
	}, [control]);
}
