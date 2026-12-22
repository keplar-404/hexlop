// Key prefix `u/<user>/c/<chat>/` is the owner check; no file table.
import { zValidator } from "@hono/zod-validator";
import { runOnComputer } from "@repo/shared/computer-run";
import { chatPrefix, cleanFileName, ownsKey } from "@repo/shared/files";
import { ownChat } from "@repo/shared/own-chat";
import { deleteFile, listFiles } from "@repo/shared/r2";
import { presignDownload } from "@repo/shared/r2-sign";
import { overLimitInMemory } from "@repo/shared/rate-limit";
import { isReplay } from "@repo/shared/replay";
import { chat } from "@repo/shared/schema";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, requireUser } from "./auth";
import { db } from "./db";
import { fileUpload } from "./file-upload";

const last = (key: string) => decodeURIComponent(key.split("/").pop() ?? "");
const nameOf = (key: string) => cleanFileName(last(key)) ?? "file";
// Path via stdin to block shell injection; runs as the chat's agent.
const REMOVE =
	'read -r p; case "$p" in /*) ;; *) p="$HOME/Uploads/$p";; esac; rm -f -- "$p"';

export const files = new Hono<Env>()
	.use(requireUser)
	.route("/", fileUpload)
	.get(
		"/",
		zValidator(
			"query",
			z.object({
				key: z.string().min(1).max(1024),
				inline: z.literal("1").optional(),
			}),
		),
		async (c) => {
			const { key, inline } = c.req.valid("query");
			if (!ownsKey(c.get("user").id, key))
				return c.json({ error: "Not found" }, 404);
			const name = nameOf(key);
			// HTML is never served inline: opened straight from R2 it would run unsandboxed.
			const shown = !!inline && !isReplay(name);
			// Media shown in the chat: 1-hour links, so the browser cache keeps it that long
			// instead of downloading it again every 5 minutes. Downloads keep 5-minute links.
			const url = await presignDownload(
				key,
				name,
				shown ? 60 * 60 : undefined,
				shown,
			);
			return c.json({ url }, 200);
		},
	)
	// Prefix comes from the token's user id: owner check.
	.get(
		"/list",
		zValidator("query", z.object({ chatId: z.uuid() })),
		async (c) => {
			const userId = c.get("user").id;
			// Each list is a paid R2 call; counted in memory.
			if (overLimitInMemory(`files-list:${userId}`, 20, 60_000))
				return c.json({ error: "Too many requests" }, 429);
			const prefix = chatPrefix(userId, c.req.valid("query").chatId);
			const files = (await listFiles(prefix)).map((f) => ({
				...f,
				name: nameOf(f.key),
			}));
			return c.json({ files }, 200);
		},
	)
	.delete(
		"/",
		zValidator("query", z.object({ key: z.string().min(1).max(1024) })),
		async (c) => {
			const { key } = c.req.valid("query");
			if (!ownsKey(c.get("user").id, key))
				return c.json({ error: "Not found" }, 404);
			await deleteFile(key);
			const [, , , chatId] = key.split("/");
			const [own] = !/^[\w-]{36}$/.test(chatId ?? "")
				? []
				: await db
						.select({ session: chat.eveSessionId })
						.from(chat)
						.where(ownChat(chatId, c.get("user").id));
			if (own?.session)
				// Not awaited: waking a paused computer takes seconds; the R2 delete is done.
				void runOnComputer(db, c.get("user").id, own.session, REMOVE, {
					// The cleaned name only: a decoded `%2F` or `..` in the key can't reach another path.
					stdin: nameOf(key),
					via: "File delete",
				}).catch((error) => console.error("computer delete failed", error));
			return c.json({ ok: true }, 200);
		},
	);
