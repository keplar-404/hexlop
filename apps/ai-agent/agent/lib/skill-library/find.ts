import type { LibrarySkill } from "./library";

const MOST = 30;

// Enough to choose by; thirty full texts would fill the agent's context.
const brief = (text: string) =>
	text.length > 240 ? `${text.slice(0, 240).replace(/\s+\S*$/, "")}…` : text;

export const tagsOf = (skills: LibrarySkill[]) =>
	[...new Set(skills.flatMap((s) => s.tags))].sort();

const wordsOf = (text: string) =>
	new Set(text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []);

// Skills with any of the tags: those with the most tags first, then those that share most words with the
// task. Without the words, a big tag (video: over 100 skills) always hid the same ones past MOST.
export function findByTags(skills: LibrarySkill[], tags: string[], task = "") {
	const want = new Set(tags.map((t) => t.trim().toLowerCase()));
	const words = wordsOf(task);
	const fit = (s: LibrarySkill) =>
		[...wordsOf(`${s.id} ${s.whenToUse}`)].filter((w) => words.has(w)).length;
	const hits = skills
		.map((s) => ({ s, n: s.tags.filter((t) => want.has(t)).length }))
		.filter((h) => h.n > 0)
		.map((h) => ({ ...h, fit: words.size ? fit(h.s) : 0 }))
		.sort((a, b) => b.n - a.n || b.fit - a.fit || a.s.id.localeCompare(b.s.id));
	return {
		skills: hits
			.slice(0, MOST)
			.map(({ s }) => ({ id: s.id, when_to_use: brief(s.whenToUse) })),
		...(hits.length > MOST
			? {
					note: `${hits.length - MOST} more: add a tag, or say more in the task.`,
				}
			: {}),
	};
}
