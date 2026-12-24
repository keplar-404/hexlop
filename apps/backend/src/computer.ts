// Stream goes browser to computer directly; token signed here per screen.
import { zValidator } from "@hono/zod-validator";
import {
	agentDisplay,
	agentName,
	streamToken,
	userDesktop,
} from "@repo/shared/computer";
import { keepIfUsed } from "@repo/shared/computer-awake";
import { pauseComputer } from "@repo/shared/computer-power";
import { computerOn } from "@repo/shared/computer-state";
import { videoSocket } from "@repo/shared/computer-video";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, requireUser } from "./auth";
import { db } from "./db";

export const myComputer = new Hono<Env>()
	.use(requireUser)
	.get(
		"/",
		zValidator("query", z.object({ session: z.string().max(200).optional() })),
		async (c) => {
			const { sbx, streamPassword, streamKey } = await userDesktop(
				db,
				c.get("user").id,
			);
			const { session } = c.req.valid("query");
			// Agent screens exist only on this user's computer: no cross-user access.
			const display = session ? await agentDisplay(sbx, session) : null;
			const token = await streamToken(streamKey, 5900 + (display ?? 0));
			const url = new URL(`https://${sbx.getHost(6080)}/vnc.html`);
			url.searchParams.set("autoconnect", "true");
			url.searchParams.set("resize", "scale");
			url.searchParams.set("path", `websockify?token=${token}`);
			// In the #fragment (noVNC reads both): never sent to E2B's proxy or in a Referer.
			url.hash = `password=${encodeURIComponent(streamPassword)}`;
			const videoToken = await streamToken(
				streamKey,
				videoSocket(session && display !== null ? agentName(session) : "user"),
			);
			const { startedAt } = await sbx.getInfo();
			return c.json(
				{
					url: url.toString(), // noVNC: mouse and keys
					video: `wss://${url.host}/websockify?token=${videoToken}`,
					desktop: display === null ? "yours" : "agent",
					startedAt: startedAt.toISOString(),
				},
				200,
			);
		},
	)
	.get("/status", async (c) =>
		c.json({ on: await computerOn(db, c.get("user").id) }, 200),
	)
	.post("/keep", async (c) =>
		c.json({ kept: await keepIfUsed(db, c.get("user").id) }, 200),
	)
	.post("/pause", async (c) =>
		c.json({ paused: await pauseComputer(db, c.get("user").id) }, 200),
	);
