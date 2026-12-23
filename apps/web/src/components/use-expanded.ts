import { useEffect, useState } from "react";

// A card shown over the whole window; Escape brings it back.
export function useExpanded() {
	const [expanded, setExpanded] = useState(false);
	useEffect(() => {
		if (!expanded) return;
		const onKey = (e: KeyboardEvent) =>
			e.key === "Escape" && setExpanded(false);
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [expanded]);
	return [expanded, setExpanded] as const;
}
