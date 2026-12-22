"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { API_URL } from "@/lib/api";
import { getToken } from "@/lib/auth-client";

// Loaded in the effect: xterm needs the DOM, so it can't run on the server.
// shortcut: size fixed at connect, send pty resizes if needed.
export function Terminal() {
	const ref = useRef<HTMLDivElement>(null);
	// Connecting until the shell sends its first output (the prompt).
	const [ready, setReady] = useState(false);
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		let ws: WebSocket | undefined;
		let term: import("@xterm/xterm").Terminal | undefined;
		let gone = false;
		void (async () => {
			const [{ Terminal: Xterm }, { FitAddon }, { AttachAddon }] =
				await Promise.all([
					import("@xterm/xterm"),
					import("@xterm/addon-fit"),
					import("@xterm/addon-attach"),
					import("@xterm/xterm/css/xterm.css"),
				]);
			if (gone) return;
			const css = getComputedStyle(el);
			term = new Xterm({
				cursorBlink: true,
				fontSize: 12,
				theme: { background: css.backgroundColor, foreground: css.color },
			});
			const fit = new FitAddon();
			term.loadAddon(fit);
			term.open(el);
			fit.fit();
			const t = term;
			ws = new WebSocket(`${API_URL.replace(/^http/, "ws")}/api/terminal`);
			ws.binaryType = "arraybuffer";
			ws.addEventListener("message", () => setReady(true), { once: true });
			ws.onopen = async () => {
				ws?.send(
					JSON.stringify({
						token: await getToken(),
						cols: t.cols,
						rows: t.rows,
					}),
				);
				if (ws) t.loadAddon(new AttachAddon(ws));
			};
			ws.onclose = () => {
				setReady(true);
				t.write("\r\n[disconnected: reopen the tab to reconnect]\r\n");
			};
		})();
		return () => {
			gone = true;
			ws?.close();
			term?.dispose();
		};
	}, []);
	return (
		<div className="relative h-full">
			<div
				ref={ref}
				className="h-full bg-sidebar p-2 text-sidebar-foreground"
			/>
			{!ready && (
				<div
					role="status"
					className="absolute inset-0 flex items-center justify-center gap-2 bg-sidebar text-sm text-muted-foreground"
				>
					<LoaderCircleIcon className="size-4 animate-spin" aria-hidden />
					Terminal is connecting…
				</div>
			)}
		</div>
	);
}
