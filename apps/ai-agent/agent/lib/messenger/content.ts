import { resolveModel } from "@repo/shared/provider-refs";
import { presignDownload } from "@repo/shared/r2-sign";
import type { MessageContent } from "eve/channels";
import type { Kept } from "../keep-upload";

// eve sends the picture's link again on later calls, so it must last the session.
const LINK_SECONDS = 7 * 24 * 60 * 60;

// The message with its files: the model gets each file's id, and sees pictures directly.
export async function withKept(
	text: string,
	files: Kept[],
	model: string | null,
): Promise<MessageContent> {
	if (!files.length) return text;
	const note = `${text || "Here is a file."}\n\n${files.map((f) => f.note).join("\n")}`;
	const pictures = files.filter((f) => f.type.startsWith("image/"));
	if (!pictures.length || resolveModel(model).vision === false) return note;
	return [
		{ type: "text", text: note },
		...(await Promise.all(
			pictures.map(async (f) => ({
				type: "file" as const,
				data: await presignDownload(f.key, f.name, LINK_SECONDS),
				mediaType: f.type,
				filename: f.name,
			})),
		)),
	];
}
