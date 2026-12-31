import type { Link } from "@repo/shared/messengers";
import { readStored } from "@repo/shared/stored-file";
import { chunks } from "../messenger/chunks";
import type { Outlet } from "../messenger/outlet";
import { slack } from "./api";
import { buttonBlocks, textBlock } from "./blocks";

// Where in the person's private messages: the channel, the thread when they wrote in one, and the message
// that shows "is working…" while the agent works.
export type Where = { channel: string; thread?: string; at?: string };

export const attributesOf = ({ channel, thread, at }: Where) => ({
	slackIn: channel,
	...(thread ? { slackReply: thread } : {}),
	...(at ? { slackAt: at } : {}),
});

const text = (v: unknown) => (typeof v === "string" ? v : undefined);
export const whereOf = (
	a: Record<string, unknown> | undefined,
): Where | undefined =>
	typeof a?.slackIn === "string"
		? { channel: a.slackIn, thread: text(a.slackReply), at: text(a.slackAt) }
		: undefined;

// Slack takes 12,000 characters of Markdown in a message.
const MAX = 11_000;

export function slackOutlet(link: Link, where?: Where): Outlet {
	const [team, user] = link.externalId.split(":");
	const channel = async () =>
		where?.channel ??
		(
			await slack<{ channel: { id: string } }>(team, "conversations.open", {
				users: user,
			})
		).channel.id;
	const status = async (words: string) => {
		const thread_ts = where?.thread ?? where?.at;
		if (thread_ts)
			await slack(team, "assistant.threads.setStatus", {
				channel_id: where?.channel,
				thread_ts,
				status: words,
			});
	};
	return {
		async say(markdown, buttons) {
			const to = await channel();
			const parts = chunks(markdown, MAX);
			for (const [i, part] of parts.entries())
				await slack(team, "chat.postMessage", {
					channel: to,
					thread_ts: where?.thread,
					text: part.slice(0, 300),
					blocks: [
						textBlock(part),
						...(i === parts.length - 1 ? buttonBlocks(buttons) : []),
					],
					unfurl_links: false,
				});
		},
		async file(file) {
			const { upload_url, file_id } = await slack<{
				upload_url: string;
				file_id: string;
			}>(team, "files.getUploadURLExternal", {
				filename: file.name,
				length: file.size,
			});
			const sent = await fetch(upload_url, {
				method: "POST",
				body: (await readStored(file.key)).bytes,
				signal: AbortSignal.timeout(120_000),
			});
			if (!sent.ok) throw new Error(`Slack upload failed (${sent.status})`);
			await slack(team, "files.completeUploadExternal", {
				files: [{ id: file_id, title: file.name }],
				channel_id: await channel(),
				thread_ts: where?.thread,
			});
		},
		busy: () => status("is working…"),
		idle: () => status(""),
		typed: (command) => `\`/hexlop ${command}\``,
	};
}
