// Vercel's Bun preset finds this Bun.serve() call and runs the app as a Vercel Function (WebSockets
// included). Locally, `bun run dev` serves src/index.ts's default export instead.
import server from "./index";

Bun.serve(server);
