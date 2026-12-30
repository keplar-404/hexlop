import { zValidator } from "@hono/zod-validator";
import {
	libraryFile,
	libraryJob,
	libraryKey,
	libraryNode,
	libraryPassage,
	libraryPrefix,
} from "@repo/shared/library";
import { wholeGraph } from "@repo/shared/library-graph";
import { deletePrefix } from "@repo/shared/r2";
import { presignDownload } from "@repo/shared/r2-sign";
import { and, asc, eq, gte, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "../auth";
import { db } from "../db";
import { uuidParam } from "../params";
import { limited } from "../redis";
import { wakeQueue } from "./queue";
import { startOpen } from "./steps";
import { setFile } from "./work";

const PASSAGES = 40;

const own = async (userId: string, id: string) =>
	(
		await db
			.select()
			.from(libraryFile)
			.where(and(eq(libraryFile.id, id), eq(libraryFile.userId, userId)))
	)[0];

export const oneFile = new Hono<Env>()
	.get(
		"/graph",
		zValidator("query", z.object({ file: z.uuid().optional() })),
		async (c) =>
			c.json(
				await wholeGraph(db, c.get("user").id, c.req.valid("query").file),
				200,
			),
	)
	// The file, a link to show it, and its passages from `from` on.
	.get(
		"/:id",
		uuidParam,
		zValidator(
			"query",
			z.object({ from: z.coerce.number().int().min(0).default(0) }),
		),
		async (c) => {
			const file = await own(c.get("user").id, c.req.valid("param").id);
			if (!file) return c.json({ error: "Not found" }, 404);
			const [url, passages] = await Promise.all([
				presignDownload(
					file.viewKey ?? libraryKey(file),
					file.viewKey ? `${file.name}.pdf` : file.name,
					60 * 60,
					true,
				),
				db
					.select({
						n: libraryPassage.n,
						page: libraryPassage.page,
						heading: libraryPassage.heading,
						text: libraryPassage.text,
						marks: libraryPassage.marks,
						unsure: libraryPassage.unsure,
					})
					.from(libraryPassage)
					.where(
						and(
							eq(libraryPassage.fileId, file.id),
							gte(libraryPassage.n, c.req.valid("query").from),
						),
					)
					.orderBy(asc(libraryPassage.n))
					.limit(PASSAGES),
			]);
			const { id, name, status, note, pages, gaps } = file;
			const shown =
				file.viewKey || file.type === "application/pdf"
					? ("pdf" as const)
					: /^image\/(png|jpeg|webp|gif|avif)$/.test(file.type)
						? ("image" as const)
						: ("text" as const);
			return c.json(
				{
					file: { id, name, status, note, pages, gaps },
					url,
					shown,
					passages,
					more: passages.length === PASSAGES,
				},
				200,
			);
		},
	)
	.post(
		"/:id/unlock",
		uuidParam,
		zValidator("json", z.object({ password: z.string().min(1).max(200) })),
		async (c) => {
			const file = await own(c.get("user").id, c.req.valid("param").id);
			if (file?.status !== "locked") return c.json({ error: "Not found" }, 404);
			if (await limited(`library-unlock:${file.id}`, 10, 60 * 60_000))
				return c.json({ error: "Too many tries. Wait an hour." }, 429);
			// Goes straight to the work; the password itself is never saved here.
			const callId = await startOpen(file, c.req.valid("json").password);
			await db
				.update(libraryJob)
				.set({ status: "todo", callId, runAt: sql`now()` })
				.where(
					and(eq(libraryJob.fileId, file.id), eq(libraryJob.step, "open")),
				);
			await setFile(file.id, { status: "working", note: null });
			void wakeQueue();
			return c.json({ ok: true }, 200);
		},
	)
	.delete("/:id", uuidParam, async (c) => {
		const userId = c.get("user").id;
		const file = await own(userId, c.req.valid("param").id);
		if (!file) return c.json({ error: "Not found" }, 404);
		await deletePrefix(libraryPrefix(userId, file.id));
		// Its jobs, passages and links go with it; then the dots nothing points at any more.
		await db.delete(libraryFile).where(eq(libraryFile.id, file.id));
		await db
			.delete(libraryNode)
			.where(
				and(
					eq(libraryNode.userId, userId),
					sql`not exists (select 1 from library_link l where ${libraryNode.id} in (l.from_id, l.to_id))`,
				),
			);
		return c.json({ ok: true }, 200);
	});
