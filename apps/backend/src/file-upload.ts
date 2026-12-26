import { zValidator } from "@hono/zod-validator";
import {
	ALLOWED_FILE_TYPES,
	cleanFileName,
	fileKey,
	MAX_FILE_BYTES,
	UPLOAD_MB_PER_DAY,
} from "@repo/shared/files";
import { ownChat } from "@repo/shared/own-chat";
import { presignDownload, presignUpload } from "@repo/shared/r2-sign";
import { DAY_MS } from "@repo/shared/rate-limit";
import { chat } from "@repo/shared/schema";
import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "./auth";
import { db } from "./db";
import { SESSION_SECONDS } from "./files-lib";
import { quota } from "./redis";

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
		// Storage cap: at most UPLOAD_MB_PER_DAY signed per user per day (counted by declared size,
		// which the signed upload enforces), so one account can't fill the bucket.
		if (
			await quota(
				`upload-mb:${userId}`,
				UPLOAD_MB_PER_DAY,
				DAY_MS,
				Math.ceil(size / 1024 ** 2),
			)
		)
			return c.json(
				{
					error:
						"Today's upload allowance (2 GB) is used up. Try again tomorrow.",
				},
				429,
			);
		const name = cleanFileName(c.req.valid("json").name) ?? "file";
		const key = fileKey(userId, chatId, name);
		const [put, read] = await Promise.all([
			// Signed for this exact size and type, so nothing else can be sent.
			presignUpload(key, { name, type, size }),
			presignDownload(key, name, SESSION_SECONDS),
		]);
		return c.json({ key, name, put, read }, 200);
	},
);
