import { IMAGE, TEXT } from "./skill-types";
import {
	MAX_DEPTH,
	MAX_DESCRIPTION,
	MAX_IMAGE_BYTES,
	MAX_SKILL_BYTES,
	MAX_SKILL_FILES,
	MAX_TEXT_BYTES,
	type SkillFile,
} from "./skills";
export const SKILL_NAME = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

const PART = /^[a-zA-Z0-9][a-zA-Z0-9 ._-]{0,99}$/;

// macOS/Windows junk: dropped quietly.
const JUNK = /(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$)/;

export type CheckedFile = { path: string; type: string; bytes: Uint8Array };

export type SkillProblem = { file: string; issue: string };

export type CheckedSkill =
	| { ok: true; name: string; description: string; files: CheckedFile[] }
	| { ok: false; problems: SkillProblem[] };

export const trimDescription = (d: string, max = 160) =>
	d.length > max ? `${d.slice(0, max - 1).trimEnd()}…` : d;

const utf8 = new TextDecoder("utf-8", { fatal: true });

export function frontmatter(text: string) {
	const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
	if (!m) return {};
	const out: Record<string, string> = {};
	for (const line of m[1].split(/\r?\n/)) {
		const kv = /^(name|description):\s*(.*)$/.exec(line);
		if (kv) out[kv[1]] = kv[2].trim().replace(/^(["'])(.*)\1$/, "$2");
	}
	return out as { name?: string; description?: string };
}

export function checkSkill(upload: SkillFile[]): CheckedSkill {
	const input = upload.filter((f) => !JUNK.test(f.path));
	const problems: SkillProblem[] = [];
	const bad = (file: string, issue: string) => problems.push({ file, issue });
	if (input.length === 0)
		return { ok: false, problems: [{ file: "", issue: "No files." }] };
	if (input.length > MAX_SKILL_FILES)
		bad(
			"",
			`Too many files (${input.length}); the limit is ${MAX_SKILL_FILES}.`,
		);
	const total = input.reduce((n, f) => n + f.bytes.byteLength, 0);
	if (total > MAX_SKILL_BYTES)
		bad(
			"",
			`The skill is ${(total / 1048576).toFixed(1)} MB; the limit is 10 MB.`,
		);

	const first = input[0].path.split("/")[0];
	const nested =
		input.every(
			(f) => f.path.split("/").length > 1 && f.path.split("/")[0] === first,
		) && !input.some((f) => f.path === "SKILL.md");
	const files: CheckedFile[] = [];
	const seen = new Set<string>();
	for (const f of input) {
		const path = nested ? f.path.split("/").slice(1).join("/") : f.path;
		const parts = path.split("/");
		if (
			!path ||
			path.includes("\\") ||
			parts.length > MAX_DEPTH ||
			!parts.every((p) => PART.test(p) && !p.endsWith("."))
		) {
			bad(
				f.path,
				"Not an allowed file name (hidden files, `..`, odd characters or too deep).",
			);
			continue;
		}
		if (seen.has(path)) {
			bad(f.path, "The same file twice.");
			continue;
		}
		seen.add(path);
		const ext = path.split(".").pop()?.toLowerCase() ?? "";
		const image = IMAGE[ext];
		if (image) {
			if (f.bytes.byteLength > MAX_IMAGE_BYTES)
				bad(path, "Images can be at most 5 MB.");
			else if (!image.magic(f.bytes)) bad(path, `Not a real .${ext} image.`);
			else files.push({ path, type: image.type, bytes: f.bytes });
			continue;
		}
		const type = TEXT[ext];
		if (!type) {
			bad(path, `.${ext} files aren't allowed. Only text, code and images.`);
			continue;
		}
		if (f.bytes.byteLength > MAX_TEXT_BYTES) {
			bad(path, "Text files can be at most 1 MB.");
			continue;
		}
		let text: string;
		try {
			text = utf8.decode(f.bytes);
		} catch {
			bad(path, "Not a text file (it isn't UTF-8).");
			continue;
		}
		if (text.includes("\0")) bad(path, "Not a text file (it has null bytes).");
		else files.push({ path, type: `${type}; charset=utf-8`, bytes: f.bytes });
	}

	const skillMd = files.find((f) => f.path === "SKILL.md");
	let name = "";
	let description = "";
	if (!skillMd)
		bad("SKILL.md", "Every skill needs a SKILL.md at the top of its folder.");
	else {
		const meta = frontmatter(utf8.decode(skillMd.bytes));
		name = meta.name ?? "";
		description = meta.description ?? "";
		if (!SKILL_NAME.test(name))
			bad(
				"SKILL.md",
				"Needs `name:` in its frontmatter: letters, digits, _ or -, at most 64.",
			);
		if (!description || description.length > MAX_DESCRIPTION)
			bad(
				"SKILL.md",
				"Needs `description:` in its frontmatter (at most 1,024 characters).",
			);
	}
	return problems.length
		? { ok: false, problems }
		: { ok: true, name, description, files };
}
