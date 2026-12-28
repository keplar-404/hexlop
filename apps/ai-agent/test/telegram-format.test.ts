import { expect, test } from "bun:test";
import { chunks } from "../agent/lib/messenger/chunks";
import { toHtml } from "../agent/lib/telegram/format";

test("Markdown becomes Telegram's tags", () => {
	expect(toHtml("# Hi\n- **a** and `x<y`\n[site](https://a.b/?x=1&y=2)")).toBe(
		'<b>Hi</b>\n• <b>a</b> and <code>x&lt;y</code>\n<a href="https://a.b/?x=1&amp;y=2">site</a>',
	);
	expect(toHtml("```ts\nif (a < b) **c**\n```")).toBe(
		"<pre>if (a &lt; b) **c**</pre>",
	);
	expect(toHtml("|a|b|\n|-|-|\n|1|2|")).toBe(
		"<pre>|a|b|\n|-|-|\n|1|2|</pre>\n",
	);
});

// Text from a web page must never become a tag or a script link.
test("tags and unsafe links stay text", () => {
	const html = toHtml('<b onclick="x">hi</b> [x](javascript:alert(1))');
	expect(html).not.toContain("<b");
	expect(html).not.toContain("<a");
	expect(toHtml('[x](https://a.b"onclick="y)')).not.toContain("<a");
});

test("long replies split, and a cut code block stays a code block", () => {
	const parts = chunks(`\`\`\`\n${"line of code\n".repeat(600)}\`\`\``, 3500);
	expect(parts.length).toBeGreaterThan(1);
	for (const p of parts) {
		expect(p.length).toBeLessThan(4096);
		expect((p.split("```").length - 1) % 2).toBe(0);
	}
	expect(chunks("short", 3500)).toEqual(["short"]);
});
