import type { Button } from "../messenger/outlet";

// Marks our own buttons; eve's start with "eve_input:".
export const OURS = "hexlop:";
export const LINK = `${OURS}link`;

// Slack hides a row's sixth button behind "+ 1 more".
const ROW = 5;

export const buttonBlocks = (buttons: Button[][] = []) => {
	const all = buttons.flat().map((b, i) => ({
		type: "button",
		text: { type: "plain_text", text: b.text.slice(0, 75) },
		...("url" in b
			? { url: b.url, action_id: `${LINK}${i}` }
			: { value: b.callback_data, action_id: `${OURS}${b.callback_data}` }),
	}));
	return Array.from({ length: Math.ceil(all.length / ROW) }, (_, i) => ({
		type: "actions",
		elements: all.slice(i * ROW, (i + 1) * ROW),
	}));
};

export const textBlock = (text: string) => ({ type: "markdown", text });

// Slack writes links as <url|text> and escapes three characters.
export const plainText = (text: string) =>
	text
		.replace(/<(https?:[^|>]+)(?:\|[^>]*)?>/g, "$1")
		.replace(/<mailto:[^|>]+\|([^>]+)>/g, "$1")
		.replaceAll("&lt;", "<")
		.replaceAll("&gt;", ">")
		.replaceAll("&amp;", "&")
		.trim();
