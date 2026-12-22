import { and, asc, eq, ilike, or } from "drizzle-orm";
import type { Db } from "./db";
import { userSkill } from "./schema-user";

export const MAX_SKILL_FILES = 50;
export const MAX_SKILL_BYTES = 10 * 1024 * 1024;
export const MAX_TEXT_BYTES = 1024 * 1024;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_SKILLS_PER_USER = 200;
export const MAX_DEPTH = 5;
export const MAX_DESCRIPTION = 1024;
export type SkillFile = { path: string; bytes: Uint8Array };
export type SkillFileInfo = { path: string; size: number; type: string };
// macOS/Windows junk: dropped quietly.
// Outside u/<user>/c/ so chat file routes can't reach it.
export const skillPrefix = (userId: string, name: string) =>
	`u/${encodeURIComponent(userId)}/s/${name}/`;
// Stops at the size/file caps: zip-bomb guard.
const brief = { name: userSkill.name, description: userSkill.description };

export const listSkills = (db: Db, userId: string, limit: number) =>
	db
		.select(brief)
		.from(userSkill)
		.where(eq(userSkill.userId, userId))
		.orderBy(asc(userSkill.name))
		.limit(limit);

export function findSkills(db: Db, userId: string, query: string) {
	const words =
		query
			.toLowerCase()
			.match(/[\p{L}\p{N}]+/gu)
			?.slice(0, 8) ?? [];
	return db
		.select(brief)
		.from(userSkill)
		.where(
			and(
				eq(userSkill.userId, userId),
				...words.map((w) =>
					or(
						ilike(userSkill.name, `%${w}%`),
						ilike(userSkill.description, `%${w}%`),
					),
				),
			),
		)
		.orderBy(asc(userSkill.name))
		.limit(10);
}

export async function getSkill(db: Db, userId: string, name: string) {
	const [row] = await db
		.select()
		.from(userSkill)
		.where(and(eq(userSkill.userId, userId), eq(userSkill.name, name)));
	return row;
}
