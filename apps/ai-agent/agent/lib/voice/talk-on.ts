import { NO_CREDITS } from "../media";

const MAX_FAILS = 3;

// Goes on after a model or network error, a few times. Says why it gave up, or nothing when it ended well.
export async function talkOn(
	once: () => Promise<unknown>,
	signal: AbortSignal,
	failed: (e: unknown) => void,
) {
	for (let fails = 0; !signal.aborted; ) {
		try {
			await once();
			return;
		} catch (e) {
			failed(e);
			// Nothing left to pay with: staying would only cost more.
			if (String(e).includes(NO_CREDITS)) return NO_CREDITS;
			if (++fails > MAX_FAILS) return "The voice isn't working right now.";
		}
	}
}
