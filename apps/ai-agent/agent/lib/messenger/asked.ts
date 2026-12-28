// What an approval is about, in words people know: an app call is shown as its action and details,
// never as the name of the tool that carries it.
export function askedFor(call: { name: string; input?: unknown } | undefined) {
	const tools = (call?.input as { tools?: unknown } | undefined)?.tools;
	if (
		!call?.name.endsWith("COMPOSIO_MULTI_EXECUTE_TOOL") ||
		!Array.isArray(tools)
	)
		return { title: null, input: call?.input };
	const all = tools as { tool_slug?: unknown; arguments?: unknown }[];
	const names = all.map((t) => {
		const words = String(t.tool_slug ?? "")
			.toLowerCase()
			.replaceAll("_", " ");
		return words.charAt(0).toUpperCase() + words.slice(1);
	});
	return {
		title: `${names.join(", ")}?`,
		input: all.length === 1 ? all[0].arguments : all,
	};
}
