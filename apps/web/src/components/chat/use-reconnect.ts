import type { UseEveAgentReturn } from "eve/react";
import { useEffect } from "react";

// eve stops trying after about 40 s without the server (laptop offline, a deploy). Coming back to the tab
// or the network reads on from there; a turn's own error stays shown.
export function useReconnect({
	error,
	session,
	resume,
}: Pick<UseEveAgentReturn, "error" | "session" | "resume">) {
	const lost = !!error && !!session;
	useEffect(() => {
		if (!lost) return;
		const back = () =>
			void (document.hidden || resume().catch(() => undefined));
		document.addEventListener("visibilitychange", back);
		window.addEventListener("online", back);
		return () => {
			document.removeEventListener("visibilitychange", back);
			window.removeEventListener("online", back);
		};
	}, [lost, resume]);
}
