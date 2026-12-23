// What the bar over selected text can ask for: a short instruction, then the words it is about.
export const FIRST = [
	{ label: "Explain", ask: "Explain this in simple words:" },
	{ label: "Shorten", ask: "Make this shorter:" },
] as const;
export const MORE = [
	{ label: "Improve", ask: "Improve the writing of this:" },
	{ label: "Tone", ask: "Rewrite this in a friendlier tone:" },
	{ label: "Grammar", ask: "Fix the grammar and spelling of this:" },
] as const;

const MAX = 4000;

export const quoted = (ask: string, text: string) =>
	`${ask}\n\n${text
		.slice(0, MAX)
		.trim()
		.split(/\n+/)
		.map((l) => `> ${l}`)
		.join("\n")}`;
