// The rules that decide what to believe, with made-up answers of the two models.
import { afterEach, expect, test } from "bun:test";
import { withoutRepeats } from "../src/library/page-check";
import { readPage, toBlocks } from "../src/library/read-page";

const LONG =
	"The company sold many units in the northern region during the whole year and paid all invoices on time before the board met again in Berlin.";
const real = globalThis.fetch;
afterEach(() => {
	globalThis.fetch = real;
});

type Said = [kind: string, text: string][] | number | "cut";
// Each call gets the next answer; returns how many were asked.
function models(...answers: Said[]) {
	const asked = { n: 0 };
	globalThis.fetch = (async () => {
		const a = answers[asked.n++];
		if (typeof a === "number") return new Response("", { status: a });
		const blocks = a === "cut" ? [] : a.map(([kind, text]) => ({ kind, text }));
		const content = JSON.stringify({ blocks });
		return Response.json({
			choices: [
				{
					message: { content },
					finish_reason: a === "cut" ? "length" : "stop",
				},
			],
		});
	}) as unknown as typeof fetch;
	return asked;
}
const page = (text = "") => ({ image: "x", text, blank: false, page: 1 });

test("the file's own text confirms: one model is enough, a wrong digit is marked", async () => {
	const asked = models([
		["text", LONG],
		["text", "Total 1,284"],
	]);
	const got = await readPage({ ...page(`${LONG} Total 1,204`), page: 7 });
	expect(asked.n).toBe(1);
	expect(got?.map((b) => [b.page, !!b.unsure])).toEqual([
		[7, false],
		[7, true],
	]);
});

test("a scan: nothing confirms its numbers", async () => {
	models([
		["text", LONG],
		["text", "Rent 1,847.50"],
	]);
	const got = await readPage(page());
	expect(got?.map((b) => !!b.unsure)).toEqual([false, true]);
});

test("a broken-off or refused answer goes to the second model", async () => {
	for (const bad of ["cut", 400, 429] as const) {
		models(bad, [["text", LONG]]);
		expect((await readPage(page()))?.[0].text).toBe(LONG);
	}
});

test("both read it wrong: the file's own text is kept, marked", async () => {
	models([["text", LONG.slice(0, 40)]], [["text", "Something else"]]);
	const got = await readPage(page(`${LONG} Total 99`));
	expect(got?.[0].text).toContain("Total 99");
	expect(got?.[0].unsure).toBe(true);
});

test("broken hidden text loses against two models that agree", async () => {
	models([["text", LONG]], [["text", LONG]]);
	const hidden =
		"Wkh frpsdqb vrog pdqb xqlwv lq wkh qruwkhuq uhjlrq gxulqj wkh zkroh bhdu dqg sdlg doo lqyrlfhv rq wlph";
	const got = await readPage(page(hidden));
	expect(got).toEqual([{ page: 1, kind: "text", text: LONG }]);
});

test("nobody can read it: a gap. No words on it: not a gap. Models down: try later", async () => {
	models("cut", 400);
	expect(await readPage(page())).toBeNull();
	models([], []);
	expect(await readPage(page())).toEqual([]);
	models(429, 503);
	await expect(readPage(page())).rejects.toThrow("503");
	expect(
		await readPage({ image: "", text: "", blank: false, page: 1 }),
	).toBeNull();
});

test("the answer becomes blocks: titles, tables, charts never sure, odd boxes dropped", () => {
	const table = "| A | B |\n|---|---|\n| 1 | 2 |";
	const answer = JSON.stringify({
		blocks: [
			{ kind: "title", text: "## Sales", box: [0, 0, 500, 100] },
			{ kind: "chart", text: table, box: [9, 9, 1, 1] },
			{ kind: "text", text: " " },
			{ kind: "title", text: "• Budget: 640" },
			{ kind: "text", text: "A | B\n---|---\n1 | 2" },
		],
	});
	expect(toBlocks(`\`\`\`json\n${answer}\n\`\`\``, 2)).toEqual([
		{ page: 2, kind: "title", text: "# Sales", box: [0, 0, 500, 100] },
		{ page: 2, kind: "table", text: table, unsure: true },
		{ page: 2, kind: "text", text: "• Budget: 640" },
		{ page: 2, kind: "table", text: "| A | B |\n| ---|--- |\n| 1 | 2 |" },
	]);
	expect(toBlocks('{"blocks":[{"kind', 2)).toBeNull();
});

test("the header of every page is kept once", () => {
	const head = (page: number) =>
		({ page, kind: "text", text: `Acme - page ${page}`, edge: true }) as const;
	const kept = withoutRepeats([head(1), head(2), { ...head(3), edge: false }]);
	expect(kept.map((b) => b.page)).toEqual([1, 3]);
});

test("a number in the header that is no page number is never lost", () => {
	const kept = withoutRepeats(
		["Fax page 1\nReference FX-111", "Fax page 2\nReference FX-222"]
			.concat("Report 2025 | Page 3 of 9", "Report 2025 | Page 4 of 9", "5")
			.map((text, i) => ({ page: i + 1, kind: "text", text, edge: true })),
	);
	expect(kept.map((b) => b.page)).toEqual([1, 2, 3]);
});

test("a slide with few words: its own text still confirms the numbers", async () => {
	models([["text", "Region 57 sold 18069 units"]]);
	const page = {
		image: "x",
		text: "Region 57 sold 18069 units",
		blank: false,
		page: 1,
	};
	expect((await readPage(page))?.[0].unsure).toBeUndefined();
});
