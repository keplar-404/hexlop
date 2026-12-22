import { Unzip, UnzipInflate } from "fflate";
import type { SkillProblem } from "./skill-check";
import { MAX_SKILL_BYTES, MAX_SKILL_FILES, type SkillFile } from "./skills";

// Stops at the size/file caps: zip-bomb guard.
export function unzipSkill(zip: Uint8Array): SkillFile[] | SkillProblem {
	const files: SkillFile[] = [];
	let total = 0;
	let problem: SkillProblem | undefined;
	try {
		const uz = new Unzip((entry) => {
			if (problem || entry.name.endsWith("/")) return;
			if (files.length >= MAX_SKILL_FILES * 2) {
				problem = { file: "", issue: "The zip has too many files." };
				return;
			}
			const chunks: Uint8Array[] = [];
			entry.ondata = (err, chunk, final) => {
				if (problem) return;
				if (err) {
					problem = {
						file: entry.name,
						issue: "This file in the zip is damaged.",
					};
					return;
				}
				total += chunk.byteLength;
				if (total > MAX_SKILL_BYTES) {
					problem = { file: "", issue: "Unpacked, the zip is over 10 MB." };
					entry.terminate();
					return;
				}
				chunks.push(chunk);
				if (final)
					files.push({ path: entry.name, bytes: Buffer.concat(chunks) });
			};
			entry.start();
		});
		uz.register(UnzipInflate);
		uz.push(zip, true);
	} catch {
		return { file: "", issue: "Not a valid .zip file." };
	}
	if (problem) return problem;
	return files.length ? files : { file: "", issue: "The zip is empty." };
}
