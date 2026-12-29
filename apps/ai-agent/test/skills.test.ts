import { expect, test } from "bun:test";
import { Glob } from "bun";

// eve puts a skill's extra files in its own sandbox, which our agent has no tool to read. So each
// built-in skill is one SKILL.md; longer detail goes in a deferred skill of its own.
test("built-in skills are one file each, with nothing the agent can't open", async () => {
	const dir = `${import.meta.dir}/../agent/skills`;
	const files = await Array.fromAsync(new Glob("**/*").scan(dir));
	expect(files.length).toBeGreaterThan(0);
	for (const file of files) {
		expect(file.replaceAll("\\", "/")).toMatch(/^[a-z0-9-]+\/SKILL\.md$/);
		const text = await Bun.file(`${dir}/${file}`).text();
		expect(text).toMatch(
			/^---\r?\ndescription: \S|^---\r?\nname: .+\r?\ndescription: \S/,
		);
		expect(text).not.toMatch(/\]\((?!https?:|#)/);
	}
});
