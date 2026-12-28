// Connects the bot (TELEGRAM_BOT_TOKEN, from @BotFather) to Hexlop.
//   Production, once:  bun scripts/telegram.ts https://<the site>
//   Dev:               bun scripts/telegram.ts    fetches messages and posts them to localhost, signed
//                      like Telegram's, so no public address is needed.
import { COMMANDS } from "../agent/lib/messenger/menu";

const secret = process.env.TELEGRAM_WEBHOOK_SECRET_TOKEN;
if (!secret) throw new Error("Set TELEGRAM_WEBHOOK_SECRET_TOKEN.");
const { telegram } = await import("../agent/lib/telegram/api");
const allowed_updates = ["message", "callback_query"];

const { username } = await telegram<{ username: string }>("getMe", {});
await telegram("setMyCommands", {
	commands: COMMANDS.map(([command, description]) => ({
		command,
		description,
	})),
});

const site = process.argv[2];
if (site) {
	const url = new URL("/telegram/webhook", site).href;
	await telegram("setWebhook", { url, secret_token: secret, allowed_updates });
	console.log(`@${username} now sends its messages to ${url}`);
	process.exit(0);
}

const local = "http://localhost:3000/telegram/webhook";
await telegram("deleteWebhook", {});
console.log(`@${username}: forwarding messages to ${local}`);
for (let offset = 0; ; ) {
	const updates = await telegram<{ update_id: number }[]>("getUpdates", {
		offset,
		timeout: 15,
		allowed_updates,
	}).catch((e: Error) => {
		console.error(e.message);
		return Bun.sleep(3000).then(() => []);
	});
	for (const u of updates) {
		offset = u.update_id + 1;
		const res = await fetch(local, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				"x-telegram-bot-api-secret-token": secret,
			},
			body: JSON.stringify(u),
		}).catch((e: Error) => e);
		console.log(u.update_id, res instanceof Error ? res.message : res.status);
	}
}
