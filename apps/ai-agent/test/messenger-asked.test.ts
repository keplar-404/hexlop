import { expect, test } from "bun:test";
import { askedFor } from "../agent/lib/messenger/asked";

test("an app action is shown as what it does, with all its details", () => {
	const args = { recipient_email: "a@b.c", body: "Hello" };
	const tools = [{ tool_slug: "GMAIL_SEND_EMAIL", arguments: args }];
	const name = "apps__COMPOSIO_MULTI_EXECUTE_TOOL";
	expect(askedFor({ name, input: { tools } })).toEqual({
		title: "Gmail send email?",
		input: args,
	});
	const two = [...tools, { tool_slug: "SLACK_POST", arguments: {} }];
	expect(askedFor({ name, input: { tools: two } }).input).toEqual(two);
	expect(askedFor({ name: "media", input: { kind: "image" } })).toEqual({
		title: null,
		input: { kind: "image" },
	});
});
