import { overLimitInMemory } from "@repo/shared/rate-limit";

// ponytail: per server copy; count in the database if we run many copies.
const PER_MINUTE = 30;

// Counted here, so a flood costs no database call, and one answer a minute.
export async function flooded(
	who: string,
	say: (text: string) => Promise<unknown>,
) {
	if (!overLimitInMemory(`messenger:${who}`, PER_MINUTE, 60_000)) return false;
	if (!overLimitInMemory(`messenger-slow:${who}`, 1, 60_000))
		await say("That's too many messages. Wait a minute, then go on.").catch(
			() => {},
		);
	return true;
}

// A stranger is told how to connect a few times an hour, not once for every message.
export const hintDue = (who: string) =>
	!overLimitInMemory(`messenger-hint:${who}`, 3, 3_600_000);
