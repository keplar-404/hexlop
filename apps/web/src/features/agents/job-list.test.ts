import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { JOBS } from "./job-list";

test("every job fits the form and names skills the library has", () => {
	const library = `${import.meta.dir}/../../../../../skill-library`;
	for (const j of JOBS) {
		expect(j.instructions.length).toBeLessThanOrEqual(4000);
		for (const s of j.skills)
			expect([s, existsSync(`${library}/${s}/SKILL.md`)]).toEqual([s, true]);
	}
});
