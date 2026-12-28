import { type Link, linkOf } from "@repo/shared/messengers";
import { settingsPath } from "@repo/shared/paths";
import { overLimit } from "@repo/shared/rate-limit";
import { claimThread, slackUser, threadOf } from "@repo/shared/slack";
import type {
	SlackAnswerContext,
	SlackAnswerSubmission,
	SlackInboundMessageContext,
	SlackMessage,
} from "eve/channels/slack";
import { addressed, agentsOf, currentAgent } from "../addressed-agent";
import { db } from "../db";
import { openInteraction } from "../open-interaction";
import { authOf, contextOf, type Sender } from "../send-to-chat";
import { site } from "../site";
import { keepFiles } from "./files";

const senderOf = (link: Link, chatId: string, s: Handle): Sender => ({
	userId: link.userId,
	chatId,
	mode: link.mode,
	model: link.model,
	picks: link.picks,
	timezone: link.timezone,
	// The thread: hooks/slack.ts notes its session there, so deleting the agent deletes its words too.
	from: { slack: "channel", slackThread: threadId(s) },
	note: "The user writes in a Slack channel: everyone there reads your reply. Share private details (mail, files, memory) only when they ask for them here. Keep replies short.",
});

const settings = () => {
	const path = settingsPath("messaging");
	return site(path) ?? `http://localhost:3000${path}`;
};

type Handle = {
	teamId: string | undefined;
	channelId: string;
	threadTs: string;
};
const threadId = (s: Handle) => `${s.teamId}:${s.channelId}:${s.threadTs}`;

const linkFor = (teamId: string | undefined, userId: string | undefined) =>
	teamId && userId
		? linkOf(db(), "slack", slackUser(teamId, userId))
		: undefined;

// A mention in a channel as a turn of the writer's own agent; null when they may not start one.
export async function slackTurn(
	ctx: SlackInboundMessageContext,
	message: SlackMessage,
) {
	const { slack, thread } = ctx;
	const writer = message.author?.userId;
	const link = await linkFor(slack.teamId, writer);
	// Seen only by the writer. An edited message never repeats it.
	const tell = async (text: string) => {
		if (writer && !ctx.edit) await thread.postEphemeral(writer, text);
		return null;
	};
	if (!link)
		return tell(
			`Connect your Hexlop account first, then write again: ${settings()}`,
		);
	if (await overLimit(db(), `slack:${link.userId}`, 30, 60_000))
		return tell("Too many messages. Wait a minute and try again.");
	const agents = await agentsOf(link.userId);
	const said = message.text.replace(/^\s*(<@\w+>\s*)+/, "");
	const picked =
		addressed(said, agents)?.agent ?? currentAgent(agents, link.agentId);
	if (!picked) return tell("Open Hexlop on the website once first.");
	const mine = await claimThread(db(), threadId(slack), {
		userId: link.userId,
		agentId: picked.id,
	});
	if (mine?.userId !== link.userId)
		return tell(
			"This thread is someone else's talk with their agent. Mention me in a new message to talk to yours.",
		);
	// An agent deleted since: the thread goes on with the usual one.
	const agent = agents.find((a) => a.id === mine.agentId) ?? picked;
	const sender = senderOf(link, agent.id, slack);
	// An edited message brought its files the first time.
	const { kept, failed } = await keepFiles(
		slack.teamId ?? "",
		ctx.edit
			? []
			: message.attachments.map((f) => ({
					name: f.name,
					mimetype: f.mimeType,
					size: f.size,
					url_private: f.url,
				})),
		{ userId: link.userId, chatId: agent.id },
	);
	if (failed.length) await tell(failed.join("\n"));
	return {
		auth: authOf(sender),
		context: [...contextOf(sender), ...kept.map((f) => f.note)],
	};
}

// Only the person an approval or question belongs to may answer it, whoever sees the buttons.
export async function slackAnswer(
	{ slack }: SlackAnswerContext,
	{ user, answers }: SlackAnswerSubmission,
) {
	const link = await linkFor(slack.teamId, user.id);
	if (!link || !answers.length) return null;
	const open = await Promise.all(
		answers.map((a) => openInteraction(link.userId, a.interactionId)),
	);
	if (open.some((o) => !o)) return null;
	const agents = await agentsOf(link.userId);
	const thread = await threadOf(db(), threadId(slack));
	const agent = currentAgent(agents, thread?.agentId ?? link.agentId);
	return agent ? { auth: authOf(senderOf(link, agent.id, slack)) } : null;
}
