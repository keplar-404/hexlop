import { installToken, removeInstall, slackApi } from "@repo/shared/slack";
import { defineSlackRenderer, slackChannel } from "eve/channels/slack";
import { db } from "../lib/db";
import { readSaved, savedFiles } from "../lib/saved-file";
import { slackAnswer, slackTurn } from "../lib/slack/turn";

// Files an agent makes or shares go into the thread too.
const files = defineSlackRenderer({
	events: {
		async "call.settled"(event, ctx, next) {
			await next();
			for (const file of savedFiles(event.data.output)) {
				try {
					const data = await readSaved(file);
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
	// What it wants to do can hold private details: in a channel only the asker gets the card.
	approvalChannel: (_request, ctx) =>
		ctx.session.auth.current?.attributes.slack === "dm"
			? "thread"
			: "direct-message",
	onAppMention: slackTurn,
	onDirectMessage: slackTurn,
	onAnswers: slackAnswer,
	async onEvent(ctx, event) {
		const teamId = ctx.envelope.team_id;
		if (event.type === "app_uninstalled" && teamId)
			await removeInstall(db(), teamId);
	},
});
