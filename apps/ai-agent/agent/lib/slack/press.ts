import type { Link } from "@repo/shared/messengers";
import { act } from "../messenger/act";
import { command } from "../messenger/menu";
import type { Ops } from "../send-to-chat";
import { buttonBlocks, LINK, textBlock } from "./blocks";
import { slackOutlet } from "./outlet";
import { senderOf } from "./sender";
import type { Pressed } from "./update";

// One of our buttons was pressed in the person's private messages.
export async function press(link: Link, p: Pressed, ops: Ops) {
	const { action_id, value = "" } = p.actions[0];
	// Slack opens the link itself.
	if (action_id.startsWith(LINK)) return;
	const where = { channel: p.channel.id, thread: p.message.thread_ts };
	if (value.startsWith("c:"))
		return command(link, slackOutlet(link, where), value.slice(2), ops);
	const said = await act(link, value, ops, (chatId) =>
		senderOf(link, chatId, where),
	);
	const blocks =
		said && typeof said === "object"
			? [textBlock(said.text), ...buttonBlocks(said.buttons)]
			: // The buttons go, so the same thing can't be pressed twice.
				[
					...p.message.blocks.filter((b) => b.type !== "actions"),
					textBlock(
						said ? `✓ ${said}` : "This was already handled or has expired.",
					),
				];
	const res = await fetch(p.response_url, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ replace_original: true, text: "Done", blocks }),
		signal: AbortSignal.timeout(15_000),
	});
	if (!res.ok) throw new Error(`Slack message not changed (${res.status})`);
}
