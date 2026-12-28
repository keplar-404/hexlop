const FENCE = "```";

// Splits a long reply at line ends; a code block cut in two is closed and opened again.
export function chunks(text: string, max: number): string[] {
	const out: string[] = [];
	let rest = text.trim() || "…";
	while (rest.length > max) {
		let at = rest.lastIndexOf("\n", max);
		if (at < max / 2) at = rest.lastIndexOf(" ", max);
		if (at < max / 2) at = max;
		let head = rest.slice(0, at);
		rest = rest.slice(at).trimStart();
		if ((head.split(FENCE).length - 1) % 2) {
			head += `\n${FENCE}`;
			rest = `${FENCE}\n${rest}`;
		}
		out.push(head);
	}
	return [...out, rest];
}
