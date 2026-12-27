import { expect, test } from "bun:test";
import { boxesOf } from "../agent/lib/file-kit/boxes";
import { answerOf } from "../agent/lib/file-kit/run";
import { offInEvents } from "../agent/lib/routine";
import { savedFiles } from "../agent/lib/saved-file";

const one = (box: unknown, label = "logo") =>
	boxesOf(JSON.stringify({ assets: [{ label, box_2d: box }] }));

test("a vision model's boxes are put in order and kept inside the picture", () => {
	expect(one([10, 20, 300, 400])[0]?.box).toEqual([10, 20, 300, 400]);
	expect(one([300, 400, 10, 20])[0]?.box).toEqual([10, 20, 300, 400]);
	expect(one([-50, 0, 5000, 1200])[0]?.box).toEqual([0, 0, 1000, 1000]);
});

test("made-up answers give no box instead of an error", () => {
	expect(one([1, 2, 3])).toEqual([]);
	expect(one([5, 5, 6, 900])).toEqual([]); // a line
	expect(one(["a", 1, 2, 3])).toEqual([]);
	for (const text of ["", "sorry, no", "{", '{"assets":"none"}', "[]"])
		expect(boxesOf(text)).toEqual([]);
	expect(
		boxesOf('```json\n{"assets":[{"label":"x","box_2d":[0,0,500,500]}]}\n```'),
	).toHaveLength(1);
});

test("at most 25 assets of a page, each with a short label", () => {
	const many = Array.from({ length: 90 }, () => ({
		label: "x".repeat(500),
		box_2d: [0, 0, 500, 500],
	}));
	const found = boxesOf(JSON.stringify({ assets: many }));
	expect(found).toHaveLength(25);
	expect(found[0]?.label).toHaveLength(60);
});

test("the computer's answer is its last line; anything else is an error, not a crash", () => {
	expect(answerOf('noise\n{"files":["/a"]}')).toMatchObject({ files: ["/a"] });
	expect(answerOf('{"error":"The PDF is damaged."}')).toEqual({
		error: "The PDF is damaged.",
	});
	for (const bad of ["", "Killed", '{"files":"x"}'])
		expect(answerOf(bad)).toHaveProperty("error");
});

test("messengers get one file or a list, at most 10", () => {
	const file = { key: "k", name: "a.png", type: "image/png", size: 1 };
	expect(savedFiles(file)).toHaveLength(1);
	expect(savedFiles({ files: Array(40).fill(file) })).toHaveLength(10);
	for (const none of [undefined, null, "x", { error: "no" }, { files: [{}] }])
		expect(savedFiles(none)).toEqual([]);
});

test("runs started by an outsider's event can't use the file tools", () => {
	for (const t of ["extract_assets", "split_file", "file_tool"])
		expect(offInEvents(t)).toBe(true);
});
