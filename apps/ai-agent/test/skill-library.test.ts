import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { findByTags, tagsOf } from "../agent/lib/skill-library/find";
import {
	libraryFolder,
	readSkill,
	skillFolders,
} from "../agent/lib/skill-library/library";

let root: string;
const put = async (path: string, text: string) => {
	await mkdir(dirname(join(root, path)), { recursive: true });
	await writeFile(join(root, path), text);
};
const md = (tags: string, when = "Use when testing.") =>
	`---\nname: A skill\ntags: ${tags}\nwhen_to_use: ${when}\n---\nSteps.`;

beforeAll(async () => {
	root = await mkdtemp(join(tmpdir(), "skills-"));
	await put("office-xlsx/SKILL.md", md("office, xlsx"));
	await put("office-xlsx/scripts/deep/make.py", "print(1)");
	await put("office-docx/SKILL.md", md("office"));
	await put("no-tags/SKILL.md", "---\nname: A\nwhen_to_use: Use it.\n---\n");
	await put("no-when/SKILL.md", md("office", ""));
	await put("Bad Name/SKILL.md", md("office"));
	await put("empty/notes.txt", "no SKILL.md");
});
afterAll(() => rm(root, { recursive: true }));

test("any folders and files of a skill are kept", async () => {
	const skill = await readSkill(root, "office-xlsx");
	expect(skill.tags).toEqual(["office", "xlsx"]);
	expect(skill.files.map((f) => f.path).sort()).toEqual([
		"SKILL.md",
		"scripts/deep/make.py",
	]);
});

test("a folder that is not a good skill is refused", async () => {
	for (const id of ["no-tags", "no-when", "Bad Name", "empty", "../x"])
		expect(readSkill(root, id)).rejects.toThrow();
});

test("skills with any of the tags are found, most tags first", async () => {
	const skills = await Promise.all(
		["office-docx", "office-xlsx"].map((id) => readSkill(root, id)),
	);
	expect(tagsOf(skills)).toEqual(["office", "xlsx"]);
	const ids = (...tags: string[]) =>
		findByTags(skills, tags).skills.map((s) => s.id);
	expect(ids("Office", "xlsx", "pdf")).toEqual(["office-xlsx", "office-docx"]);
	expect(ids("pdf")).toEqual([]);
});

test("every skill in skill-library is good, and all fit in a deploy", async () => {
	const folder = libraryFolder();
	if (!folder) throw new Error("skill-library is missing");
	const skills = await Promise.all(
		(await skillFolders(folder)).map((id) => readSkill(folder, id)),
	);
	const bytes = skills.flatMap((s) => s.files).reduce((n, f) => n + f.size, 0);
	// Past this, move the big files to R2 (skill-library/README.md).
	expect(bytes).toBeLessThan(100 * 1024 * 1024);
});
