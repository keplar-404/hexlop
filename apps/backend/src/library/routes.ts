import { zValidator } from "@hono/zod-validator";
import { credits, OutOfCredits } from "@repo/shared/credits";
import { NO_PROGRAMS, programName } from "@repo/shared/file-guard";
import { cleanFileName, MAX_FILE_BYTES, typeOf } from "@repo/shared/files";
import { libraryFile, libraryKey } from "@repo/shared/library";
import { presignUpload } from "@repo/shared/r2-sign";
import { ragReady, wakeSearch } from "@repo/shared/rag-client";
import { overUploads, UPLOADS_USED_UP } from "@repo/shared/uploads";
import { and, desc, eq, inArray } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, requireUser } from "../auth";
import { db } from "../db";
import { limited } from "../redis";
import { oneFile } from "./file-routes";
import { resume } from "./queue";
import { startFiles } from "./start";

// Many small requests would meet the write limit, so 20 files share one request (the web sends up to 100 files).
const BATCH = 20;
const MAX_FILES = 5_000;

export const library = new Hono<Env>()
	.use(requireUser)
	.get("/", async (c) => {
		const files = await db
			.select({
				id: libraryFile.id,
				name: libraryFile.name,
				size: libraryFile.size,
				status: libraryFile.status,
				note: libraryFile.note,
				pages: libraryFile.pages,
				pagesDone: libraryFile.pagesDone,
				gaps: libraryFile.gaps,
				graphed: libraryFile.graphed,
				createdAt: libraryFile.createdAt,
			})
			.from(libraryFile)
			.where(eq(libraryFile.userId, c.get("user").id))
			.orderBy(desc(libraryFile.createdAt), libraryFile.id)
			.limit(MAX_FILES);
		return c.json({ files, ready: ragReady() }, 200);
	})
	.post(
		"/upload",
		zValidator(
			"json",
			z.object({
				files: z
					.array(
						z.object({
							name: z.string().min(1).max(255),
							size: z.number().int().min(1).max(MAX_FILE_BYTES),
						}),
					)
					.min(1)
					.max(BATCH),
			}),
		),
		async (c) => {
			const userId = c.get("user").id;
			if (!ragReady())
				return c.json({ error: "Reading files is not set up yet." }, 503);
			if (await limited(`library-upload:${userId}`, 60, 60_000))
				return c.json({ error: "Too many requests. Wait a minute." }, 429);
			if ((await credits(db, userId)).available <= 0) throw new OutOfCredits();
			const asked = c.req.valid("json").files;
			const bytes = asked.reduce((sum, f) => sum + f.size, 0);
			if (await overUploads(db, userId, bytes, asked.length))
				return c.json({ error: UPLOADS_USED_UP }, 429);
			const files = await Promise.all(
				asked.map(async ({ name: raw, size }) => {
					const name = cleanFileName(raw) ?? "file";
					if (programName(name)) return { error: NO_PROGRAMS };
					const file = { id: crypto.randomUUID(), userId, name, size };
					const type = typeOf(name);
					const put = await presignUpload(
						libraryKey(file),
						{ name, type, size },
						10 * 60,
					);
					return { ...file, type, put };
				}),
			);
			const fine = files.flatMap((f) => ("put" in f ? [f] : []));
			if (fine.length)
				await db
					.insert(libraryFile)
					.values(fine.map(({ put: _, ...file }) => file));
			return c.json(
				{
					files: files.map((f) =>
						"put" in f ? { id: f.id, type: f.type, put: f.put } : f,
					),
				},
				200,
			);
		},
	)
	// The bytes are in the storage: check them and begin reading.
	.post(
		"/start",
		zValidator("json", z.object({ ids: z.array(z.uuid()).min(1).max(BATCH) })),
		async (c) => {
			const files = await db
				.select()
				.from(libraryFile)
				.where(
					and(
						eq(libraryFile.userId, c.get("user").id),
						eq(libraryFile.status, "uploading"),
						inArray(libraryFile.id, c.req.valid("json").ids),
					),
				);
			return c.json({ files: await startFiles(files) }, 200);
		},
	)
	// After "out of credits".
	.post("/resume", async (c) => {
		const userId = c.get("user").id;
		if ((await credits(db, userId)).available <= 0) throw new OutOfCredits();
		await resume(userId);
		return c.json({ ok: true }, 200);
	})
	// The page or a chat opened: get the search GPU ready before the first question.
	.post("/wake", async (c) => {
		const key = `library-wake:${c.get("user").id}`;
		if (!(await limited(key, 1, 4 * 60_000))) void wakeSearch();
		return c.json({ ok: true }, 200);
	})
	.route("/", oneFile);
