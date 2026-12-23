import { zValidator } from "@hono/zod-validator";
import { NO_TRAINING } from "@repo/shared/models";
import { DAY_MS } from "@repo/shared/rate-limit";
import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "./auth";
import { AVATAR_PROMPT } from "./avatar-prompt";
import { GEN_MODEL, save } from "./avatars-lib";
import { quota } from "./redis";

export const avatarGenerate = new Hono<Env>().post(
	"/generate",
	zValidator("json", z.object({ prompt: z.string().trim().min(2).max(300) })),
	async (c) => {
		const userId = c.get("user").id;
		if (await quota(`avatar-gen:${userId}`, 10, DAY_MS))
			return c.json(
				{ error: "You've generated 10 avatars today. Try again tomorrow." },
				429,
			);
		const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
			method: "POST",
			signal: AbortSignal.timeout(60_000),
			headers: {
				authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
				"content-type": "application/json",
			},
			body: JSON.stringify({
				model: GEN_MODEL,
				max_tokens: 1500,
				provider: NO_TRAINING,
				messages: [
					{ role: "system", content: AVATAR_PROMPT },
					{ role: "user", content: c.req.valid("json").prompt },
				],
			}),
		}).catch(() => null);
		const body = (await res?.json().catch(() => null)) as {
			choices?: { message?: { content?: string } }[];
		} | null;
		const text = body?.choices?.[0]?.message?.content ?? "";
		// The model's reply is data only: it must parse and pass the validator.
		let parsed: unknown;
		try {
			parsed = JSON.parse(
				text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
			);
		} catch {
			return c.json(
				{ error: "The model didn't return an avatar. Try again." },
				502,
			);
		}
		const r = await save(userId, parsed);
		if ("errors" in r)
			return c.json(
				{ error: "That one came out broken. Try again or reword it." },
				502,
			);
		return c.json(r, 201);
	},
);
