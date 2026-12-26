// Telegram's limit is 4096 characters after formatting; tags and escapes need the room.
const MAX = 3500;
const FENCE = "```";
// \uE000 (a character no text uses) marks where a finished block goes back in.

// Splits a long reply at line ends; a code block cut in two is closed and opened again.
export function chunks(text: string): string[] {
	const out: string[] = [];
	let rest = text.trim() || "…";
	while (rest.length > MAX) {
		let at = rest.lastIndexOf("\n", MAX);
		if (at < MAX / 2) at = rest.lastIndexOf(" ", MAX);
		if (at < MAX / 2) at = MAX;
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

const plain = (s: string) =>
	s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

// The Markdown models write, as the few HTML tags Telegram shows. All text is escaped first, so
// nothing a model or a web page wrote can become a tag.
export function toHtml(markdown: string) {
	const kept: string[] = [];
	const keep = (html: string) => `\uE000${kept.push(html) - 1}\uE000`;
	const text = markdown
		.replaceAll("\uE000", "")
		.replace(/```[^\n]*\n([\s\S]*?)(?:```|$)/g, (_, code) =>
			keep(`<pre>${plain(code.trimEnd())}</pre>`),
		)
		// Tables: Telegram has none, a fixed-width block keeps the columns.
		.replace(
			/(?:^\|.*\|[ \t]*(?:\n|$)){2,}/gm,
			(table) => `${keep(`<pre>${plain(table.trimEnd())}</pre>`)}\n`,
		)
		.replace(/`([^`\n]+)`/g, (_, code) => keep(`<code>${plain(code)}</code>`));
	return plain(text)
		.replace(
			/!?\[([^\]\n]+)\]\((https?:\/\/[^\s)"]+)\)/g,
			(_, label, url) => `<a href="${url}">${label}</a>`,
		)
		.replace(
			/^#{1,6}\s+(.+)$/gm,
			(_, title) => `<b>${title.replaceAll("**", "")}</b>`,
		)
		.replace(/^(\s*)[-*]\s+/gm, "$1• ")
		.replace(/\*\*([^\n]+?)\*\*/g, "<b>$1</b>")
		.replace(/(?<![\w*])\*([^*\n]+)\*(?![\w*])/g, "<i>$1</i>")
		.replace(/~~([^\n]+?)~~/g, "<s>$1</s>")
		.replace(/\uE000(\d+)\uE000/g, (_, i) => kept[Number(i)] ?? "");
}
