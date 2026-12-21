// No server imports: the video workflow body uses this too.
import { toolOutput } from "eve/tools";
import type { SavedFile } from "./files";

// What the model sees of a made file. The user already has it as a card, so the
// id is framed as internal: the model then answers in plain words, not with keys.
export function savedForModel(output: object) {
	if ("error" in output) return toolOutput.text(String(output.error));
	if (!("key" in output)) return toolOutput.text(JSON.stringify(output));
	const { key, name, ...rest } = output as SavedFile & Record<string, unknown>;
	const extra = Object.entries(rest)
		.filter(([k]) => k !== "size" && k !== "type")
		.map(
			([k, v]) => `
${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`,
		)
		.join("");
	return toolOutput.text(
		`${name} is made and already shown to the user as a download card. Tell them briefly what you made; don't repeat file names, ids or links.${extra}
(internal file id, only for your later tool calls: ${key})`,
	);
}
