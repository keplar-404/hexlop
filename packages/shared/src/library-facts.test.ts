import { expect, test } from "bun:test";
import { checkFacts, normName } from "./library-facts";

const passages = new Map([
	[1, "Maria Lopez joined ACME Ltd. in 2024."],
	[2, "Berlin is nice."],
]);
const person = { name: "Maria Lopez", kind: "person" };
const acme = { name: "Acme Ltd", kind: "company" };
const say = (facts: unknown[], mentions: unknown[] = []) =>
	checkFacts(
		`\`\`\`json\n${JSON.stringify({ facts, mentions })}\n\`\`\``,
		passages,
	);

test("a fact stays only when its own passage has both names", () => {
	const good = { n: 1, from: person, label: "works at", to: acme };
	expect(say([good])?.facts).toHaveLength(1);
	for (const bad of [
		{ ...good, n: 2 },
		{ ...good, n: 9 },
		{ ...good, to: { name: "Globex", kind: "company" } },
		{ ...good, to: person },
		{ ...good, label: "" },
		"junk",
	])
		expect(say([bad])?.facts).toEqual([]);
});

test("mentions are checked too, and an unknown kind is a topic", () => {
	const found = say(
		[],
		[
			{ n: 2, thing: { name: "Berlin", kind: "city" } },
			{ n: 1, thing: { name: "Berlin", kind: "place" } },
		],
	);
	expect(found?.mentions).toEqual([
		{ n: 2, thing: { name: "Berlin", kind: "topic" } },
	]);
});

test("a reply that is not JSON is an error, not an empty graph", () => {
	expect(checkFacts("Sorry, I can't.", passages)).toBeNull();
});

test("one spelling for one name, in any script", () => {
	expect(normName("ACME  Ltd.")).toBe(normName("Acme Ltd"));
	expect(normName("東京")).toBe("東京");
});
