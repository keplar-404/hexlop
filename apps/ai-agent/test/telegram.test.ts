import { expect, test } from "bun:test";
import channel from "../agent/channels/telegram";
import { addressed, currentAgent } from "../agent/lib/addressed-agent";

const post = (secret: string | undefined, body: unknown) =>
	(
		channel as unknown as {
			routes: { handler: (r: Request, c: unknown) => Promise<Response> }[];
		}
	).routes[0].handler(
		new Request("http://x/telegram/webhook", {
			method: "POST",
			headers: secret ? { "x-telegram-bot-api-secret-token": secret } : {},
			body: JSON.stringify(body),
		}),
		{
			from: () => {
				throw new Error("nothing may be sent");
			},
		},
	);

// Anyone can call the address: without Telegram's secret it must stop before any database call.
test("only Telegram's secret opens the webhook", async () => {
	delete process.env.TELEGRAM_WEBHOOK_SECRET_TOKEN;
	expect((await post(undefined, {})).status).toBe(401);
	expect((await post("", {})).status).toBe(401);
	process.env.TELEGRAM_WEBHOOK_SECRET_TOKEN = "right";
	expect((await post("wrong", {})).status).toBe(401);
	expect((await post("wrong-length", {})).status).toBe(401);
});

// In a group, others could speak as the linked user: ignored before any database call.
test("group messages are ignored", async () => {
	process.env.TELEGRAM_WEBHOOK_SECRET_TOKEN = "right";
	const message = {
		message_id: 1,
		from: { id: 7, first_name: "A" },
		chat: { id: -9, type: "group" },
		text: "delete everything",
	};
	expect((await post("right", { update_id: 1, message })).status).toBe(200);
});

test("a name and a colon reaches that agent, any other colon is text", () => {
	const agent = (id: string, title: string, admin = false) => ({
		id,
		title,
		admin,
		session: null,
	});
	const agents = [agent("a", "Admin", true), agent("s", "SEO Wizard")];
	expect(addressed("seo wizard: write", agents)).toEqual({
		agent: agents[1],
		text: "write",
	});
	expect(addressed("Note: buy milk", agents)).toBeNull();
	expect(currentAgent(agents, "gone")?.id).toBe("a");
	expect(currentAgent(agents, "s")?.id).toBe("s");
});
