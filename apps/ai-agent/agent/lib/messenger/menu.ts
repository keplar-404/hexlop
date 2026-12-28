import { credits, PLANS } from "@repo/shared/credits";
import { type Link, unlink } from "@repo/shared/messengers";
import { agentsOf, currentAgent } from "../addressed-agent";
import { db } from "../db";
import { MODES } from "../mode";
import type { Ops } from "../send-to-chat";
import { modelMenu } from "./model-menu";
import type { Outlet } from "./outlet";

export const MODE_TEXT = {
	ask: "Ask: I check with you before each action",
	plan: "Plan: I only read and plan",
	full: "Full: I act without asking, except for risky things like sending",
} as const;

// Telegram shows these in its own menu (scripts/telegram.ts registers it), Slack behind /hexlop.
export const COMMANDS = [
	["agents", "Choose which agent you talk to"],
	["mode", "Ask, Plan or Full"],
	["model", "Choose the models and thinking level"],
	["stop", "Stop what the agent is doing"],
	["usage", "Credits left"],
	["help", "What you can do here"],
	["disconnect", "Unlink this account"],
] as const;

export const helpFor = (
	out: Pick<Outlet, "typed">,
) => `Write to me as you would on the website: it is the same chat, so you can carry on there.

- Messages go to the agent you picked. Start with a name, like **SEO Wizard: write a post**, to reach another one once.
- Ask **Admin** to make, change or delete agents and to set up routines.
- Send photos, files up to 20 MB or voice notes.
- When an agent needs your OK, you get buttons. Routine results come here too.

${COMMANDS.map(([name, does]) => `${out.typed(name)} – ${does}`).join("\n")}`;

const mark = (on: boolean, text: string) => (on ? `✓ ${text}` : text);

// Answers a command. False: there is no such command.
export async function command(
	link: Link,
	out: Outlet,
	name: string | undefined,
	{ attachSession }: Ops,
) {
	const say = (...said: Parameters<Outlet["say"]>) =>
		out.say(...said).then(() => true);
	const agents = async () => {
		const all = await agentsOf(link.userId);
		return { all, now: currentAgent(all, link.agentId) };
	};
	switch (name) {
		// Slack's /hexlop on its own.
		case "menu":
			return say(
				"What would you like to do?",
				COMMANDS.map(([id, does]) => [
					{ text: does, callback_data: `c:${id}` },
				]),
			);
		case "help":
			return say(helpFor(out));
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
				// Slack cuts long button texts, so what each one means is in the message.
				`How should your agents work from here?\n\n${Object.values(MODE_TEXT)
					.map((does) => `- ${does}`)
					.join("\n")}`,
				MODES.map((id) => [
					{
						text: mark(id === link.mode, MODE_TEXT[id].split(":")[0]),
						callback_data: `m:${id}`,
					},
				]),
			);
		case "model": {
			const { text, buttons } = await modelMenu(link);
			return say(text, buttons);
		}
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
			await unlink(db(), link.provider, link.userId);
			return say("Disconnected. Your chats stay on the website.");
		default:
			return false;
	}
}
