import { expect, test } from "bun:test";
import { appActions, helperAction } from "./tool-app";

const teams = {
	slug: "microsoft_teams",
	name: "Microsoft Teams",
	logo: "https://x.dev/t.png",
	connected: true,
};

test("an app's action is said in plain words, with that app's logo", () => {
	const r = appActions(["GMAIL_SEND_EMAIL"], []);
	expect(r.action).toBe("Send email in Gmail");
	expect(r.apps[0].logo).toEndWith("/gmail");
});

test("an app slug with an underscore is matched whole", () => {
	const r = appActions(["MICROSOFT_TEAMS_POST_MESSAGE"], [teams]);
	expect(r.action).toBe("Post message in Microsoft Teams");
	expect(r.apps).toEqual([teams]);
});

test("several actions name the first; the provider's own helpers have no app", () => {
	const r = appActions(["GMAIL_SEND_EMAIL", "GMAIL_ADD_LABEL"], []);
	expect(r.action).toBe("Send email in Gmail and 1 more");
	expect(r.apps).toHaveLength(1);
	expect(appActions(["COMPOSIO_SEARCH_TOOLS"], []).apps).toEqual([]);
	expect(helperAction("apps__COMPOSIO_SEARCH_TOOLS")).toBe(
		"Search tools in your apps",
	);
	expect(helperAction("web_search")).toBeUndefined();
});
