// What the library tools share: who asks, and the address a source chip opens.
import { libraryFile } from "@repo/shared/library";
import type { Said } from "@repo/shared/library-graph";
import { passagePath } from "@repo/shared/paths";
import { and, eq, ne } from "drizzle-orm";
import type { defineDynamic } from "eve";
import { appUserId, db } from "./db";

const site = () => process.env.WEB_URL ?? "http://localhost:3000";
export const passageUrl = (fileId: string, n: number) =>
	`${site()}${passagePath(fileId, n)}`;

// A line of the graph, with the passage that says it.
export const say = (l: Said) => ({
	fact: `${l.fromName} — ${l.label} → ${l.toName}`,
	url: passageUrl(l.fileId, l.n),
	title: l.file,
});

type Ctx = Parameters<Parameters<typeof defineDynamic>[0]>[0];
// The file tools and their rules are offered only to people who uploaded files in Settings: for everyone
// else a chat works, and costs, as if they didn't exist.
export const withLibrary =
	<T>(what: T) =>
	async (ctx: Ctx) => {
		const userId = appUserId(ctx.session.auth.current);
		if (!userId) return null;
		const some = await ctx.memo(
			["library", userId, ctx.turn?.id ?? null],
			async () =>
				(
					await db()
						.select({ id: libraryFile.id })
						.from(libraryFile)
						.where(
							and(
								eq(libraryFile.userId, userId),
								ne(libraryFile.status, "uploading"),
							),
						)
						.limit(1)
				).length > 0,
		);
		return some ? what : null;
	};

export const NO_USER = "Sign in to search your files.";
export const UNSURE =
	"Hard to read on the page: say so if you use a name or number from it.";

export const ownFile = async (userId: string, id: string) =>
	(
		await db()
			.select()
			.from(libraryFile)
			.where(and(eq(libraryFile.id, id), eq(libraryFile.userId, userId)))
	)[0];

// Files that can't be searched yet, or not fully: the agent must not take "not found" for "not there".
export async function notComplete(userId: string) {
	const rows = await db()
		.select({
			name: libraryFile.name,
			status: libraryFile.status,
			gaps: libraryFile.gaps,
		})
		.from(libraryFile)
		.where(eq(libraryFile.userId, userId));
	const waiting = rows.filter(
		(f) => f.status !== "ready" && f.status !== "uploading",
	);
	const gaps = rows.filter((f) => f.gaps.length);
	return {
		files: rows.length,
		...(waiting.length
			? {
					notSearchable: waiting
						.slice(0, 10)
						.map((f) => `${f.name} (${f.status})`),
				}
			: {}),
		...(gaps.length
			? {
					unreadPages: gaps
						.slice(0, 10)
						.map((f) => `${f.name}: page ${f.gaps.slice(0, 20).join(", ")}`),
				}
			: {}),
	};
}
