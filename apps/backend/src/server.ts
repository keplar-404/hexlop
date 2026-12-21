// Vercel's Bun preset finds this Bun.serve() call and runs the app as a Vercel Function (WebSockets
// included). Locally, `bun run dev` serves src/index.ts's default export instead.
import entry from "./index";

Bun.serve({
	...entry,
	// Hono's Bun WebSocket helper reads `env.server` when env has that key, and Vercel's server object
	// has one of its own (not the Bun server): hand it the real server, so upgrade() is found.
	fetch: (request, server) => entry.fetch(request, { server }),
});
