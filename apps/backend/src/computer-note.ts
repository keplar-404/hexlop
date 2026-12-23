import { computerRow, isMoving } from "@repo/shared/computer-state";
import { credits } from "@repo/shared/credits";
import { decryptKey, encryptKey } from "@repo/shared/provider-keys";
import { db } from "./db";

const NOTE = "monitor"; // keeps a note from ever opening as a model key, or the other way round

// The monitor's facts from Neon. The browser carries them back in a note that only this server can
// open, and only for the same user, so watching reads neither Neon nor Redis. Display only: a size
// change always reads Neon.
export async function readFacts(userId: string) {
	const [row, me] = await Promise.all([
		computerRow(db, userId),
		credits(db, userId),
	]);
	return {
		at: Date.now(),
		sandboxId: row?.sandboxId,
		moving: isMoving(row),
		base: {
			plan: me.plan,
			left: me.left,
			size: row?.size ?? me.computerSize,
			made: !!row, // false: `size` is what the first computer will start with
		},
	};
}
export type Facts = Awaited<ReturnType<typeof readFacts>>;

// Changed, broken or someone else's note: undefined, so Neon is read.
export function openNote(userId: string, note?: string) {
	try {
		return note
			? (JSON.parse(decryptKey(userId, NOTE, note)) as Facts)
			: undefined;
	} catch {
		return undefined;
	}
}

export const sealNote = (userId: string, facts: Facts) =>
	encryptKey(userId, NOTE, JSON.stringify(facts));
