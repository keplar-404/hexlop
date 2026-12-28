import { slackApi } from "@repo/shared/slack";
import { z } from "zod";
import { webUrl } from "./auth";

// Slack sends the user back to our signed-in settings page, never to an open route: the page passes
// the code on, so it can only join the account that started.
const BACK = `${webUrl}/dh/settings/messaging`;

// What the bot may do in a workspace.
const SCOPES = [
	"app_mentions:read",
	"chat:write",
	"commands",
	"files:read",
	"files:write",
	"im:history",
	"im:write",
];

const app = () => {
	const { SLACK_CLIENT_ID: id, SLACK_CLIENT_SECRET: secret } = process.env;
	return id && secret ? { id, secret } : null;
};
export const slackReady = () => !!app();

// `add` puts the bot in a workspace (often an admin's job); otherwise it only signs one person in.
export function slackLink(add: boolean, state: string) {
	const url = new URL(
		add
			? "https://slack.com/oauth/v2/authorize"
			: "https://slack.com/openid/connect/authorize",
	);
	url.search = new URLSearchParams({
		client_id: app()?.id ?? "",
		redirect_uri: BACK,
		state,
		scope: add ? SCOPES.join(",") : "openid profile",
		...(add ? {} : { response_type: "code" }),
	}).toString();
	return url.href;
}

async function slack(method: string, body: Record<string, string>) {
	const { token, ...form } = body;
	const res = await fetch(new URL(method, slackApi()), {
		method: "POST",
		headers: token ? { authorization: `Bearer ${token}` } : {},
		body: new URLSearchParams(form),
		signal: AbortSignal.timeout(15_000),
	});
	const reply = (await res.json()) as { ok?: boolean; error?: string };
	if (!reply.ok) throw new Error(`Slack ${method}: ${reply.error}`);
	return reply;
}

const exchange = (method: string, code: string) =>
	slack(method, {
		client_id: app()?.id ?? "",
		client_secret: app()?.secret ?? "",
		code,
		redirect_uri: BACK,
	});

const added = z.object({
	access_token: z.string(),
	team: z.object({ id: z.string(), name: z.string() }),
	authed_user: z.object({ id: z.string() }),
});
const person = z.object({
	"https://slack.com/team_id": z.string(),
	"https://slack.com/team_name": z.string().default("Slack"),
	"https://slack.com/user_id": z.string(),
});

// Who came back from Slack, as Slack itself says; `token` only when the bot was added.
export async function slackPerson(add: boolean, code: string) {
	if (add) {
		// An organization-wide install names no team; it fails here.
		const r = added.parse(await exchange("oauth.v2.access", code));
		return {
			teamId: r.team.id,
			team: r.team.name,
			userId: r.authed_user.id,
			token: r.access_token,
		};
	}
	const { access_token } = z
		.object({ access_token: z.string() })
		.parse(await exchange("openid.connect.token", code));
	const who = person.parse(
		await slack("openid.connect.userInfo", { token: access_token }),
	);
	return {
		teamId: who["https://slack.com/team_id"],
		team: who["https://slack.com/team_name"],
		userId: who["https://slack.com/user_id"],
		token: null,
	};
}
