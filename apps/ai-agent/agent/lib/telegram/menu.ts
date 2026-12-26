import { credits, PLANS } from "@repo/shared/credits";
import { type Link, unlink } from "@repo/shared/messengers";
import { findModel } from "@repo/shared/models";
import { models } from "@repo/shared/models-list";
import { agentsOf, currentAgent } from "../addressed-agent";
import { db } from "../db";
import type { Ops } from "../send-to-chat";
import { type Button, sendText } from "./api";

export const MODE_TEXT = {
	ask: "Ask: I check with you before each action",
	plan: "Plan: I only read and plan",
	full: "Full: I act without asking, except for risky things like sending",
} as const;

// Shown in Telegram's own menu (scripts/telegram.ts registers it).
export const COMMANDS = [
	["agents", "Choose which agent you talk to"],
	["mode", "Ask, Plan or Full"],
	["model", "Choose the AI model"],
	["stop", "Stop what the agent is doing"],
	["usage", "Credits left"],
	["help", "What you can do here"],
	["disconnect", "Unlink this Telegram account"],
] as const;

export const HELP = `Write to me as you would on the website: it is the same chat, so you can carry on there.

- Messages go to the agent you picked. Start with a name, like **SEO Wizard: write a post**, to reach another one once.
- Ask **Admin** to make, change or delete agents and to set up routines.
- Send photos, files up to 20 MB or voice notes.
- When an agent needs your OK, you get buttons. Routine results come here too.

${COMMANDS.map(([name, does]) => `/${name} – ${does}`).join("\n")}`;

const mark = (on: boolean, text: string) => (on ? `✓ ${text}` : text);

// Answers a /command. False: it isn't one, so it goes to the agent as a message.
export async function command(
	link: Link,
	text: string,
	{ attachSession }: Ops,
) {
	const name = /^\/([a-z]+)(?:@\w+)?(?:\s|$)/i.exec(text)?.[1].toLowerCase();
	const say = (body: string, buttons?: Button[][]) =>
		sendText(link.externalId, body, buttons).then(() => true);
	const agents = async () => {
		const all = await agentsOf(link.userId);
		return { all, now: currentAgent(all, link.agentId) };
	};
	switch (name) {
		case "start":
		case "help":
			return say(HELP);
		case "agents": {
			const { all, now } = await agents();
			// shortcut: the 50 newest; more need the "Name: message" form.
			const rows = all
				.slice(0, 50)
				.map((a) => [
					{ text: mark(a.id === now?.id, a.title), callback_data: `g:${a.id}` },
				]);
			return say("Who do you want to talk to?", rows);
		}
		case "mode":
			return say(
				"How should your agents work from here?",
				Object.entries(MODE_TEXT).map(([id, label]) => [
					{ text: mark(id === link.mode, label), callback_data: `m:${id}` },
				]),
			);
		case "model":
			return say(
				"Which model should answer here?",
				models.map((m) => [
					{
						text: mark(m.id === findModel(link.model).id, m.name),
						callback_data: `o:${m.id}`,
					},
				]),
			);
		case "stop": {
			const { now } = await agents();
			const done =
				now?.session &&
				(await attachSession(now.session)
					.cancel()
					.catch(() => null));
			return say(done ? "Stopping." : "Nothing is running.");
		}
		case "usage": {
			const c = await credits(db(), link.userId);
			return say(
				`**${Math.floor(c.left)} credits left**\nPlan: ${PLANS[c.plan].name}. The month ends ${c.periodEnd.toDateString()}.`,
			);
		}
		case "disconnect":
			await unlink(db(), "telegram", link.userId);
			return say("Disconnected. Your chats stay on the website.");
		default:
			return false;
	}
}
