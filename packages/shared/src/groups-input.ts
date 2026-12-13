// Browser-safe: zod only, shared by the web form and the backend route.
import { z } from "zod";

export const MAX_MEMBERS = 10; // agents besides the Admin

export const newGroup = z.object({
	name: z.string().trim().min(1, "Name the group.").max(60),
	members: z
		.array(z.uuid())
		.min(1, "Pick at least one agent.")
		.max(MAX_MEMBERS, `Up to ${MAX_MEMBERS} agents.`),
});

// A group helper's prompt starts with this line, so the UI and the cap can tell who it is.
export const AS_MEMBER = /^You are the chat agent "([^"]{1,200})"/;

// The one member a message names with @, or undefined (none, several, or @everyone).
// Shared so the agent's routing and the chat's avatar agree on who spoke.
export function soleMention<T extends { name: string }>(
	text: string,
	members: readonly T[],
): T | undefined {
	const t = text.toLowerCase();
	if (t.includes("@everyone")) return undefined;
	const hit = members.filter((m) => {
		const at = `@${m.name.toLowerCase()}`;
		for (let i = t.indexOf(at); i >= 0; i = t.indexOf(at, i + 1))
			if (!/\w/.test(t[i + at.length] ?? "")) return true;
		return false;
	});
	return hit.length === 1 ? hit[0] : undefined;
}
