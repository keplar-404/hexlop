import { installToken, slackApi } from "@repo/shared/slack";
import { callSlackApi } from "eve/channels/slack";
import { db } from "../db";

// One call to Slack as the workspace's bot.
export async function slack<T = Record<string, unknown>>(
	teamId: string,
	operation: string,
	body: Record<string, unknown>,
): Promise<T> {
	const botToken = await installToken(db(), teamId);
	if (!botToken) throw new Error(`Slack workspace not connected: ${teamId}`);
	const res = await callSlackApi({
		api: { apiBaseUrl: slackApi() },
		botToken,
		operation,
		body,
	});
	if (!res.ok) throw new Error(`Slack ${operation}: ${res.error}`);
	return res as T;
}
