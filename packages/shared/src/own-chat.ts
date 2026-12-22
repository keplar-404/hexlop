import { type AnyColumn, and, eq } from "drizzle-orm";
import { chat } from "./schema";

// The chat `id` (a value, or a column in a join), only if `userId` owns it.
export const ownChat = (id: string | AnyColumn, userId: string) =>
	and(eq(chat.id, id), eq(chat.userId, userId));
