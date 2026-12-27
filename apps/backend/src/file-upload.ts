import { zValidator } from "@hono/zod-validator";
import { NO_PROGRAMS, programName } from "@repo/shared/file-guard";
import {
	ALLOWED_FILE_TYPES,
	cleanFileName,
	MAX_FILE_BYTES,
} from "@repo/shared/files";
import { ownChat } from "@repo/shared/own-chat";
import { presignDownload, presignUpload } from "@repo/shared/r2-sign";
import { chat } from "@repo/shared/schema";
import { uploadKey } from "@repo/shared/upload-age";
import {
	overUploads,
	UPLOADS_TOO_FAST,
	UPLOADS_USED_UP,
	uploadsTooFast,
} from "@repo/shared/uploads";
import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "./auth";
import { db } from "./db";
import { SESSION_SECONDS } from "./files-lib";

export const fileUpload = new Hono<Env>().post(
	"/upload",
	zValidator(
		"json",
		z.object({
			chatId: z.uuid(),
			name: z.string().min(1).max(255),
			type: z.string().refine((t) => ALLOWED_FILE_TYPES.has(t)),
			size: z.number().int().min(1).max(MAX_FILE_BYTES),
		}),
	),
	async (c) => {
		const { chatId, type, size } = c.req.valid("json");
		const userId = c.get("user").id;
		const [own] = !/^[\w-]{36}$/.test(chatId ?? "")
			? []
			: await db
					.select({ id: chat.id })
					.from(chat)
					.where(ownChat(chatId, userId));
		if (!own) return c.json({ error: "Not found" }, 404);
		const name = cleanFileName(c.req.valid("json").name) ?? "file";
		// By name here; what is really inside is checked at first use (stored-file.ts).
		if (programName(name)) return c.json({ error: NO_PROGRAMS }, 415);
		if (await uploadsTooFast(db, userId))
			return c.json({ error: UPLOADS_TOO_FAST }, 429);
		// By the declared size, which the signed upload enforces.
		if (await overUploads(db, userId, size))
			return c.json({ error: UPLOADS_USED_UP }, 429);
		const key = uploadKey(userId, chatId, name);
		const [put, read] = await Promise.all([
			// Signed for this exact size and type, so nothing else can be sent.
			presignUpload(key, { name, type, size }),
			presignDownload(key, name, SESSION_SECONDS),
		]);
		return c.json({ key, name, put, read }, 200);
	},
);
