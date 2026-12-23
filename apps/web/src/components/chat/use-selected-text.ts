import { useEffect, useState } from "react";

const NAME = "ask-about";

// The words picked in one of the agent's replies, once the pointer lets go of them.
// Typing in the bar takes the browser's own highlight away, so ours stays (globals.css).
export function useSelectedText() {
	const [picked, setPicked] = useState<{ text: string; range: Range }>();
	useEffect(() => {
		let down = false;
		let wait: ReturnType<typeof setTimeout>;
		const read = () => {
			clearTimeout(wait);
			wait = setTimeout(() => {
				const s = getSelection();
				if (down || !s?.rangeCount || s.isCollapsed) return;
				const range = s.getRangeAt(0).cloneRange();
				const at = range.commonAncestorContainer;
				const el = at instanceof Element ? at : at.parentElement;
				const text = s.toString().trim();
				if (text.length > 1 && el?.closest("[data-reply]"))
					setPicked({ text, range });
			}, 200);
		};
		const press = () => {
			down = true;
		};
		const release = () => {
			down = false;
			read();
		};
		document.addEventListener("selectionchange", read);
		document.addEventListener("pointerdown", press);
		document.addEventListener("pointerup", release);
		document.addEventListener("pointercancel", release);
		return () => {
			clearTimeout(wait);
			document.removeEventListener("selectionchange", read);
			document.removeEventListener("pointerdown", press);
			document.removeEventListener("pointerup", release);
			document.removeEventListener("pointercancel", release);
		};
	}, []);
	useEffect(() => {
		if (!picked || !("highlights" in CSS)) return;
		CSS.highlights.set(NAME, new Highlight(picked.range));
		return () => void CSS.highlights.delete(NAME);
	}, [picked]);
	return [picked, () => setPicked(undefined)] as const;
}
