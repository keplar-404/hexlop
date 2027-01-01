// Vercel's Bun preset: one Bun.serve() call. (Vercel currently serves src/index.ts's default export,
// which carries the same config; this file keeps the preset's documented entry.)

import { catalogFor } from "./composio-catalog";
import entry from "./index";
import { startWorker } from "./jobs";
import { wakeQueue } from "./library/queue";

Bun.serve(entry);
void startWorker(); // the job queue, when REDIS_URL is set
void wakeQueue(); // library files a restart interrupted
// Have the app list ready before anyone opens Connected apps.
if (process.env.COMPOSIO_API_KEY) void catalogFor().catch(() => {});
