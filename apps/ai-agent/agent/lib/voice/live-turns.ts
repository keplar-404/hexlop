// An answer is due and nothing more came.
const STUCK_MS = 15_000;

// Whose turn it is on a live line, and whether an answer that is due stays out.
export function newTurns(now = Date.now) {
	let active = now();
	let busy = false;
	// They began to speak and no answer has begun since.
	let owed = false;
	let talked = false;
	const expect = () => {
		busy = true;
		active = now();
	};
	return {
		// An answer was asked for.
		expect,
		// Somebody makes a sound now.
		active() {
			active = now();
		},
		hears(talking: boolean) {
			if (talking && !talked) owed = true;
			talked = talking;
		},
		theySpeak() {
			owed = true;
		},
		// Real words, not a cough. They can be written down after the answer: then nothing is owed.
		theySaid() {
			if (owed) expect();
		},
		answers() {
			expect();
			owed = false;
		},
		// It works on what they said, maybe without a word.
		works() {
			owed = false;
		},
		done() {
			busy = false;
			active = now();
		},
		busy: () => busy,
		stuck: () => busy && now() - active > STUCK_MS,
		quietMs: () => now() - active,
	};
}
