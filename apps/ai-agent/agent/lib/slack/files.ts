import { installToken } from "@repo/shared/slack";
import { db } from "../db";
import { type Kept, keepUpload, MAX_SENT_BYTES } from "../keep-upload";
import type { SlackFile } from "./update";

// The bot's token goes to Slack only; a file shared from elsewhere (Google Drive) is just a link.
export const fromSlack = (url: string | undefined) => {
	const at = url && URL.canParse(url) ? new URL(url) : null;
	return at?.protocol === "https:" && at.hostname === "files.slack.com";
};

// Null when it is too big.
export async function readFile(
	team: string,
	{ url_private: url = "", size = 0 }: SlackFile,
	max = MAX_SENT_BYTES,
) {
	const token = fromSlack(url) && (await installToken(db(), team));
	if (!token) throw new Error("not a file of this workspace");
	if (size > max) return null;
	const res = await fetch(url, {
		headers: { authorization: `Bearer ${token}` },
		signal: AbortSignal.timeout(60_000),
	});
	// Without the files:read permission Slack answers with its sign-in page.
	if (!res.ok || res.redirected)
		throw new Error(`Slack file not read (${res.status})`);
	if (Number(res.headers.get("content-length")) > max) return null;
	const bytes = new Uint8Array(await res.arrayBuffer());
	return bytes.byteLength > max ? null : bytes;
}

// The message's files, kept in the agent's chat. eve's own way puts them in its sandbox, where our agents
// (on the user's computer) can't open them.
export async function keepFiles(
	team: string,
	files: SlackFile[],
	owner: { userId: string; chatId: string },
) {
	const kept: Kept[] = [];
	const failed: string[] = [];
	for (const file of files.filter((f) => fromSlack(f.url_private))) {
		const name = file.name ?? "file";
		const got = await keepUpload(owner, { name, type: file.mimetype }, () =>
			readFile(team, file),
		).catch((e) => {
			console.error("Slack file not kept", e);
			return { error: "Slack didn't hand it over. Send it again." };
		});
		if ("error" in got) failed.push(`${name}: ${got.error}`);
		else kept.push(got);
	}
	return { kept, failed };
}
