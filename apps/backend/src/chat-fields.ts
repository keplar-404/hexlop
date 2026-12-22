import { zValidator } from "@hono/zod-validator";
import { AVATAR_REF } from "@repo/shared/avatar";
import { z } from "zod";
import { webUrl } from "./auth";

export const chatId = zValidator(
	"param",
	z.object({ id: z.uuid() }),
	(result, c) => {
		if (!result.success) return c.json({ error: "Not found" }, 404);
	},
);

export const instructions = z.string().trim().max(4000).optional();
export const MAX_CHATS = 500;
export const avatar = z.string().regex(AVATAR_REF).nullable().optional();

export const eveUrl = process.env.EVE_URL ?? webUrl;
