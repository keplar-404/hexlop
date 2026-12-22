// Vercel's Bun preset: one Bun.serve() call. (Vercel currently serves src/index.ts's default export,
// which carries the same config; this file keeps the preset's documented entry.)
import entry from "./index";
import { startWorker } from "./jobs";

Bun.serve(entry);
void startWorker(); // the job queue, when REDIS_URL is set
