import { avatarId, checkAvatar, MAX_USER_AVATARS } from "@repo/shared/avatar";
import { userAvatar } from "@repo/shared/schema-user";
import { count, eq, sql } from "drizzle-orm";
import { db } from "./db";

export const GEN_MODEL = "google/gemini-3.8-flash";

export async function save(userId: string, input: unknown) {
	const checked = checkAvatar(input);
	if (!checked.ok) return { errors: checked.errors } as const;
	const id = await avatarId(checked.json);
	// One query: how many, and whether this one is already saved (then it's a no-op, even at the cap).
	const [{ n, have }] = await db
		.select({
			n: count(),
			have: sql<boolean>`bool_or(${userAvatar.id} = ${id})`,
		})
		.from(userAvatar)
		.where(eq(userAvatar.userId, userId));
	if (have) return { id, definition: checked.value } as const;
	if (n >= MAX_USER_AVATARS)
		return {
			errors: [
				`You can keep ${MAX_USER_AVATARS} custom avatars. Delete one first.`,
			],
		} as const;
	// Same content, same id: saving it again is a no-op.
	await db
		.insert(userAvatar)
		.values({ userId, id, definition: checked.value })
		.onConflictDoNothing();
	return { id, definition: checked.value } as const;
}
