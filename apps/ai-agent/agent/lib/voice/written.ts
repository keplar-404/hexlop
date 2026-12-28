import type { Line } from "./prompt";

// What was said on a call, a line each; our own notes to the model aren't part of it.
export async function written(lines: Line[], them = "") {
	const said = await Promise.all(
		lines
			.filter((l) => l.who !== "note")
			.map(async (l) => `${l.who === "you" ? "You: " : them}${await l.text}`),
	);
	return said.join("\n");
}
// The newest ones, for work asked for in a call: the voice often leaves out details, e.g. the agreed time.
export const lastWritten = (lines: Line[], them?: string) =>
	written(lines.filter((l) => l.who !== "note").slice(-12), them);
