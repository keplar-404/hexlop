import type { Link } from "@repo/shared/messengers";
import { addressed, agentsOf, currentAgent } from "../addressed-agent";
import { withKept } from "../messenger/content";
import { type Ops, sendToChat } from "../send-to-chat";
import { plainText } from "./blocks";
import { keepFiles } from "./files";
import { slackOutlet } from "./outlet";
import { senderOf } from "./sender";
import type { Direct } from "./update";
import { heard, isVoice } from "./voice";

// A private message to the bot, sent on to the agent's own chat.
export async function direct(
	link: Link,
	{ event, event_id, team_id }: Direct,
	ops: Ops,
) {
	const where = {
		channel: event.channel,
		thread: event.thread_ts,
		at: event.ts,
	};
	const out = slackOutlet(link, where);
	let text = plainText(event.text);
	const clip = event.files.find(isVoice);
	if (clip) {
		const words = await heard(team_id, link.userId, clip);
		if ("error" in words) return out.say(words.error);
		text = [text, words.text].filter(Boolean).join("\n");
		await out.say(`*${words.text}*`);
	}
	const agents = await agentsOf(link.userId);
	const named = addressed(text, agents);
	const agent = named?.agent ?? currentAgent(agents, link.agentId);
	if (!agent)
		return out.say("Open Hexlop on the website once first, then write again.");
	void out.busy().catch(() => {});
	const { kept, failed } = await keepFiles(
		team_id,
		event.files.filter((f) => !isVoice(f)),
		{ userId: link.userId, chatId: agent.id },
	);
	if (failed.length) await out.say(failed.join("\n"));
	const content = await withKept(named?.text ?? text, kept, link.model);
	if (!content.length) return out.idle();
	await sendToChat(
		ops,
		senderOf(link, agent.id, where),
		content,
		`slack:${event_id}`,
	);
}
