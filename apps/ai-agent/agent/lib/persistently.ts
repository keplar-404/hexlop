// eve never retries a hook, so this does: 3 tries, then false = not done (logged each time).
export async function persistently(
	what: string,
	run: () => PromiseLike<unknown>,
) {
	for (let i = 0; i < 3; i++) {
		try {
			await run();
			return true;
		} catch (e) {
			console.error(what, e);
			await new Promise((r) => setTimeout(r, 500 * 2 ** i));
		}
	}
	return false;
}
