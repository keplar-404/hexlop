// The door: only our backend gets in (packages/shared/src/file-opener.ts). When all places are taken the
// answer is 503, and the piece of work stays in the backend's queue.
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { handle } from "./locked";

const PORT = Number(process.env.PORT ?? 8790);
const AT_ONCE = 4;

const token = process.env.OPENER_TOKEN;
if (!token) {
	console.log(
		"file-opener not started: set OPENER_TOKEN (see .env.example). Uploaded files wait until it runs.",
	);
	process.exit(0);
}

const Ask = z.object({
	url: z.url(),
	name: z.string().default(""),
	put: z.url().optional(),
	password: z.string().default(""),
	start: z.number().int().min(1).default(1),
	count: z.number().int().min(1).max(20).default(1),
});
export type Ask = z.infer<typeof Ask>;

const secret = Buffer.from(`Bearer ${token}`);
const allowed = (req: Request) => {
	const said = Buffer.from(req.headers.get("authorization") ?? "");
	return said.length === secret.length && timingSafeEqual(said, secret);
};

let busy = 0;
const work = (job: "open" | "draw") => async (req: Request) => {
	if (!allowed(req)) return new Response(null, { status: 401 });
	const ask = Ask.safeParse(await req.json().catch(() => null));
	if (!ask.success) return new Response(null, { status: 400 });
	if (busy >= AT_ONCE) return new Response(null, { status: 503 });
	busy++;
	try {
		return Response.json(await handle(job, ask.data));
	} catch (e) {
		// The storage did not answer, or this server could not start a process: worth another try.
		console.error(`${job}:`, (e as Error).message);
		return new Response(null, { status: 502 });
	} finally {
		busy--;
	}
};

Bun.serve({
	port: PORT,
	// Railway's private network speaks IPv6; this answers both.
	hostname: "::",
	idleTimeout: 0,
	routes: {
		"/": new Response("ok"),
		"/open": { POST: work("open") },
		"/draw": { POST: work("draw") },
	},
});
console.log(`file-opener on ${PORT}, ${AT_ONCE} files at once`);
