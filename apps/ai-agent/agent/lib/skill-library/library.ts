// Hexlop's own skills: folders in skill-library/ at the top of the repo, deployed with the app.
import { existsSync } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { frontmatter } from "@repo/shared/skill-check";
import { MAX_DESCRIPTION, MAX_SKILL_BYTES } from "@repo/shared/skills";

export type LibrarySkill = {
	id: string;
	name: string;
	tags: string[];
	whenToUse: string;
	folder: string;
	files: { path: string; size: number }[];
};

// More than a user may upload: the video skills carry their styles, templates and sounds.
const MAX_FILES = 300;
export const SKILL_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

// The agent runs from a different folder in dev, in tests and on the server, always inside the repo.
export function libraryFolder(from = process.cwd()) {
	for (let dir = from; ; dir = dirname(dir)) {
		const folder = join(dir, "skill-library");
		if (existsSync(join(folder, "README.md"))) return folder;
		if (dirname(dir) === dir) return null;
	}
}

// Throws with the reason when the folder is not a good skill.
export async function readSkill(
	root: string,
	id: string,
): Promise<LibrarySkill> {
	if (!SKILL_ID.test(id)) throw new Error("Bad folder name");
	const folder = join(root, id);
	const found = await readdir(folder, { recursive: true, withFileTypes: true });
	const files = await Promise.all(
		found
			.filter((f) => f.isFile())
			.map(async (f) => {
				const full = join(f.parentPath, f.name);
				return {
					path: relative(folder, full).replaceAll("\\", "/"),
					size: (await stat(full)).size,
				};
			}),
	);
	if (files.length > MAX_FILES) throw new Error("Too many files");
	if (files.reduce((n, f) => n + f.size, 0) > MAX_SKILL_BYTES)
		throw new Error("Too big");
	const meta = frontmatter(await readFile(join(folder, "SKILL.md"), "utf8"));
	const tags = (meta.tags ?? "").split(",").map((t) => t.trim());
	const whenToUse = meta.when_to_use ?? "";
	if (!meta.name) throw new Error("SKILL.md needs a name");
	if (!tags.every((t) => SKILL_ID.test(t)))
		throw new Error("SKILL.md needs tags: small letters, digits and -");
	if (!whenToUse || whenToUse.length > MAX_DESCRIPTION)
		throw new Error("SKILL.md needs when_to_use, at most 1,024 characters");
	files.sort((a, b) => a.path.localeCompare(b.path));
	return { id, name: meta.name, tags, whenToUse, folder, files };
}

export async function skillFolders(root: string) {
	const all = await readdir(root, { withFileTypes: true });
	return all.filter((d) => d.isDirectory()).map((d) => d.name);
}

let loaded: Promise<LibrarySkill[]> | undefined;

// Read once: the folder changes only with a deploy (in dev, restart after adding a skill).
export function library() {
	loaded ??= load();
	return loaded;
}

async function load() {
	const root = libraryFolder();
	if (!root) {
		console.error("skill-library folder not found; no library skills");
		return [];
	}
	const read = (await skillFolders(root)).map((id) =>
		// One broken skill must not hide the others. The test finds it before a deploy.
		readSkill(root, id).catch((error) => {
			console.error(`skill-library/${id} left out:`, error);
			return null;
		}),
	);
	return (await Promise.all(read)).filter((s) => s !== null);
}

// Its tools are offered only when there is something to find.
export const whenStocked =
	<T>(tool: T) =>
	async () =>
		(await library()).length ? tool : null;
