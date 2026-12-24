// A step's label often repeats what it worked on ("Fetch https://x"): split it into the action
// and the thing, so the row says the action and the chip holds the thing.
export function toolGist(label: string, input: unknown) {
	const i = (input ?? {}) as Record<string, unknown>;
	const v = i.query ?? i.command ?? i.text ?? i.url;
	if (typeof v !== "string" || !v.trim()) return { title: label };
	const chip = v.trim();
	// Some labels cut a long command at 60 characters.
	const said = [v, chip, v.slice(0, 60)].find((s) => label.includes(s));
	if (!said) return { title: label, chip };
	const title = label
		.replace(said, () => "")
		.replace(/[“”`"]/g, "")
		.replace(/\s+/g, " ")
		.trim()
		.replace(/\s+for\s*(?=,|$)|:$/, "");
	return { title: title || label, chip };
}
