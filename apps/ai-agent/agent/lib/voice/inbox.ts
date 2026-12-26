// What waits for the agent's next answer: words it heard, or news from outside the call.
export function newInbox() {
	const heard: Buffer[] = [];
	let news = false;
	let wake = () => {};
	return {
		hear(said: Buffer) {
			heard.push(said);
			wake();
		},
		news() {
			news = true;
			wake();
		},
		wake: () => wake(),
		// False when nothing came for this long.
		async wait(ms: number) {
			if (heard.length || news) return true;
			return new Promise<boolean>((done) => {
				const timer = setTimeout(() => done(false), ms);
				wake = () => {
					clearTimeout(timer);
					done(true);
				};
			});
		},
		// Empties it at once: what comes while the answer is made gets an answer of its own.
		take() {
			const all = { pcm: Buffer.concat(heard.splice(0)), news };
			news = false;
			return all;
		},
	};
}
