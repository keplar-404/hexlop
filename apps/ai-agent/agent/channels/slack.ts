import { installToken, removeInstall, slackApi } from "@repo/shared/slack";
import { readStored } from "@repo/shared/stored-file";
import { defineSlackRenderer, slackChannel } from "eve/channels/slack";
import { call } from "eve/events";
import { db } from "../lib/db";
import { savedFiles } from "../lib/saved-file";
import { slackAnswer, slackTurn } from "../lib/slack/turn";

// Files an agent makes or shares go into the thread too.
const files = defineSlackRenderer({
	events: {
		async "call.settled"(event, ctx, next) {
			await next();
			for (const file of savedFiles(
				event.data.output,
				call(ctx.view, event.data.callId)?.name,
			)) {
				try {
					const data = (await readStored(file.key)).bytes;
					await ctx.channel.slack.uploadFiles([
						{ data, filename: file.name, mimeType: file.type },
					]);
				} catch (e) {
					// It is saved in the agent's chat anyway.
					console.error("file not sent to Slack", file.name, e);
				}
			}
		},
	},
});

// One app in many workspaces: each has its own token, and each person talks to their own agents.
export default slackChannel({
	api: { apiBaseUrl: slackApi() },
	credentials: {
		botToken: async ({ teamId }) => {
			const token = teamId && (await installToken(db(), teamId));
			if (!token) throw new Error(`Slack workspace not connected: ${teamId}`);
			return token;
		},
	},
	renderers: [files],
	// lib/slack/files.ts takes them: eve would put them where our agents can't open them.
	uploadPolicy: "disabled",
	// What it wants to do can hold private details: only the asker gets the card.
	approvalChannel: () => "direct-message",
	onAppMention: slackTurn,
	// slack-inbox.ts answers those; without this eve would, to anyone.
	onDirectMessage: () => null,
	onAnswers: slackAnswer,
	async onEvent(ctx, event) {
		const teamId = ctx.envelope.team_id;
		if (event.type === "app_uninstalled" && teamId)
			await removeInstall(db(), teamId);
	},
});
