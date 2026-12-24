// Token comes in the first message, never the URL (keeps it out of logs).
import { userFromBearer } from "@repo/shared/auth";
import { IDLE_MS } from "@repo/shared/computer";
import { prepayComputer } from "@repo/shared/credit-holds";
import { OutOfCredits } from "@repo/shared/credits";
import { terminalComputer } from "@repo/shared/terminal";
import { Hono } from "hono";
import { upgradeWebSocket } from "hono/bun";
import type { WSContext } from "hono/ws";
import { z } from "zod";
import { allowedOrigin } from "./auth";
import { db } from "./db";
import { quota } from "./redis";

const Hello = z.object({
	token: z.string().min(1).max(8192),
	cols: z.number().int().min(10).max(500),
	rows: z.number().int().min(5).max(200),
});

const MAX_MS = 60 * 60_000;

// A line in the terminal itself, so the user sees why it stopped.
const say = (ws: WSContext, text: string) =>
	ws.send(new TextEncoder().encode(`\r\n\x1b[33m${text}\x1b[0m\r\n`));

async function open(hello: string, ws: WSContext) {
	let parsed: z.infer<typeof Hello>;
	try {
		parsed = Hello.parse(JSON.parse(hello));
	} catch {
		return null;
	}
	const user = await userFromBearer(`Bearer ${parsed.token}`);
	if (!user || (await quota(`terminal:${user.id}`, 10, 60_000))) return null;
	// Also reboots a computer shut down from inside (`poweroff`).
	const sbx = await terminalComputer(db, user.id);
	const pty = await sbx.pty.create({
		cols: parsed.cols,
		rows: parsed.rows,
		user: "root",
		cwd: "/root",
		timeoutMs: MAX_MS,
		onData: (d) => ws.send(new Uint8Array(d)),
	});
	// kill() is SIGKILL, so wait() rejects on every close; an uncaught rejection crashes Bun.
	let over = false;
	pty
		.wait()
		.catch(() => {})
		.finally(() => {
			over = true;
			ws.close();
		});
	// Typing keeps the computer on: E2B's pause timer restarts at most once a minute.
	let awake = Date.now();
	return {
		send: (d: Uint8Array) => {
			if (Date.now() - awake > 60_000) {
				awake = Date.now();
				// Credits module: keeping it on is paid like any connect.
				prepayComputer(db, user.id, IDLE_MS)
					.then(() => sbx.setTimeout(IDLE_MS))
					.catch((e) => {
						if (!(e instanceof OutOfCredits)) return;
						say(ws, e.message);
						sbx.pty.kill(pty.pid).catch(() => {});
					});
			}
			return sbx.pty.sendInput(pty.pid, d);
		},
		// Already over (the computer paused): a message to it would wake it up again.
		kill: () => over || sbx.pty.kill(pty.pid).catch(() => false),
	};
}

export const terminal = new Hono().get(
	"/",
	// Cross-site WebSocket hijacking: only our own web app may open one.
	async (c, next) => {
		if (!allowedOrigin(c.req.header("origin") ?? ""))
			return c.json({ error: "Forbidden" }, 403);
		await next();
	},
	upgradeWebSocket(() => {
		let pty: ReturnType<typeof open> | undefined;
		const bytes = new TextEncoder();
		return {
			onMessage(e, ws) {
				const text =
					typeof e.data === "string"
						? e.data
						: new TextDecoder().decode(e.data as ArrayBuffer);
				if (!pty) {
					pty = open(text, ws).catch((error) => {
						if (error instanceof OutOfCredits) say(ws, error.message);
						else console.error("terminal open failed", error);
						return null;
					});
					pty.then((p) => p ?? ws.close(1008, "Unauthorized"));
					return;
				}
				pty.then((p) => p?.send(bytes.encode(text))).catch(() => {});
			},
			onClose() {
				pty?.then((p) => p?.kill());
			},
		};
	}),
);
