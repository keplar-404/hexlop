// \uE000 (a character no text uses) marks where a finished block goes back in.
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
