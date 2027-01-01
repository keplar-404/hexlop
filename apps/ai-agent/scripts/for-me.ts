// Measures lib/meeting/for-me.ts with the real model: bun --env-file=../../.env scripts/for-me.ts
import { isForMe } from "../agent/lib/meeting/for-me";
import { reactionTo } from "../agent/lib/meeting/reaction";

// [is it for "Zoe Sales helper", what was said before, the last words]
const SITUATIONS: [boolean, string, string][] = [
	[true, "Ann: we need the price", "Ann: Zoe, what does the pro plan cost?"],
	[true, "Bob: I'm not sure", "Bob: maybe the AI can check that for us?"],
	[true, "Ann: how is the weather?", "Ann: hey Zoey, can you look it up"],
	[true, "you: It is $25. Do you want the details?", "Ann: yes please"],
	[true, "you: Which day suits you?", "Bob: Tuesday would work"],
	[true, "you: Sorry, which city?", "Ann: Berlin"],
	[true, "Ann: thanks", "Ann: our assistant, please leave the call now"],
	[true, "Bob: ok", "Bob: Zoe puedes resumir lo que hemos dicho?"],
	[true, "Bob: done", "Bob: agent, write that down and send it to Ann"],
	[true, "Bob: ok", "Bob: জোয়ি, ঢাকায় এখন কি বৃষ্টি হচ্ছে?"],
	[
		true,
		"Ann: when do we launch?|you: On the 15th of February.",
		"Bob: And what should we finish first?",
	],
	[true, "you: It is $25 a month.", "Ann: and for a whole year?"],
	[
		true,
		"Bob: জোয়ি, ঢাকায় এখন কি বৃষ্টি হচ্ছে?|you: ঢাকায় হালকা বৃষ্টি হচ্ছে।",
		"Ann: Zoe, email Bob the launch plan by five.",
	],
	// As it went in a test meeting (2027-01-01); the machine heard the name as another word.
	[
		true,
		"Bob: Sarah, can you share your screen, please?|Ann: Zoe, we just got our first big customer! When do we launch?|you: Oh, congratulations! The launch is on the fifteenth.",
		"Bob: And what should we finish first?",
	],
	[
		true,
		"you: Oh, congratulations! The launch is on the fifteenth.|Bob: And what should we finish first?|you: The landing page, then the ads.",
		"Bob: জয়ী ঢাকায় এখন কি বৃষ্টি হচ্ছে?",
	],
	[
		false,
		"you: The landing page, then the ads.",
		"Ann: Bob, did you send the invoice yesterday?",
	],
	[
		false,
		"Ann: when do we launch?|you: On the 15th of February.",
		"Bob: Ann, can you share your screen please?",
	],
	[false, "you: On the 15th of February.", "Bob: Ann, is that fine for you?"],
	[false, "Ann: we need the price", "Ann: Bob, what do you think?"],
	[false, "Bob: hi", "Bob: Zoe told me it costs 25 dollars, so I'm fine"],
	[false, "you: It is $25.", "Ann: okay Bob, can you send me the contract?"],
	[false, "Ann: how was the weekend", "Bob: great, we went hiking"],
	[false, "Ann: I'll share my screen", "Ann: can everyone see it?"],
	[false, "Bob: we have an agent in Berlin", "Ann: is that agent expensive?"],
	[false, "Ann: the sales went up", "Bob: that's a big help for the team"],
	[false, "you: You're welcome.", "Bob: so Ann, about the budget"],
	[false, "Ann: let me find it", "Ann: um, one second"],
	[false, "Ann: my phone's AI is bad", "Bob: yes the assistant is useless"],
	[false, "Bob: bye all", "Ann: bye, see you on Monday Bob"],
];

const times: number[] = [];
let right = 0;
for (const [want, before, text] of SITUATIONS) {
	const at = Date.now();
	const lines = before
		.split("|")
		.map((l) =>
			l.startsWith("you: ")
				? { who: "you" as const, text: l.slice(5) }
				: { who: "them" as const, text: l },
		);
	const got = await isForMe(text, {
		name: "Zoe Sales helper",
		lines: [...lines, { who: "them", text }],
		spokeAt: 0,
	});
	times.push(Date.now() - at);
	if (got) console.log(text, "->", await reactionTo(text, lines));
	if (got === want) right++;
	else console.log(`wrong (${got}): ${before} | ${text}`);
}
times.sort((a, b) => a - b);
console.log(
	`${right}/${SITUATIONS.length} right, middle time ${times[times.length >> 1]} ms, slowest ${times.at(-1)} ms`,
);
