import type { LibrarySkill } from "./library";

const MOST = 30;

// Enough to choose by; thirty full texts would fill the agent's context.
const brief = (text: string) =>
	text.length > 240 ? `${text.slice(0, 240).replace(/\s+\S*$/, "")}…` : text;

export const tagsOf = (skills: LibrarySkill[]) =>
	[...new Set(skills.flatMap((s) => s.tags))].sort();

// Skills with any of the tags, those with the most of them first.
export function findByTags(skills: LibrarySkill[], tags: string[]) {
	const want = new Set(tags.map((t) => t.trim().toLowerCase()));
	const hits = skills
		.map((s) => ({ s, n: s.tags.filter((t) => want.has(t)).length }))
		.filter((h) => h.n > 0)
		.sort((a, b) => b.n - a.n || a.s.id.localeCompare(b.s.id));
	return {
		skills: hits
			.slice(0, MOST)
			.map(({ s }) => ({ id: s.id, when_to_use: brief(s.whenToUse) })),
		...(hits.length > MOST
			? { note: `${hits.length - MOST} more: add a tag to narrow it down.` }
			: {}),
	};
}
