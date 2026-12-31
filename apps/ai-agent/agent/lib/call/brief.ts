import { readShared } from "@repo/shared/memory";
import { chatHistory } from "../chat-history";
import { db } from "../db";
import type { Caller } from "./hello";

// Every answer of the call pays for all of this again, so each part is short.
const part = (title: string, text: string | null, max: number) =>
	text?.trim() ? `${title}:\n${text.trim().slice(0, max)}` : "";

// What the voice knows when it picks up: who it is, whom it talks to, and what they wrote last.
export async function briefOf(c: Caller) {
	const [{ content, business }, history] = await Promise.all([
		readShared(db(), c.userId),
		chatHistory(c.chatId, c.userId),
	]);
	const last = (history ?? [])
		.slice(-8)
		.map(
			(m) => `${m.role === "user" ? "User" : "You"}: ${m.text.slice(0, 300)}`,
		)
		.join("\n");
	return [
		`Your name is "${c.name}".`,
		part("What the user told you to be and do", c.instructions, 2000),
		part("What you remember about the user", content, 2000),
		part("The user's business", business, 2000),
		part("Your own notes", c.memory, 1000),
		part("The last messages of your chat with them", last, 3000),
	]
		.filter(Boolean)
		.join("\n\n");
}
