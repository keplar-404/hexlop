import {
	defineRailway,
	github,
	project,
	redis,
	service,
	volume,
} from "railway/iac";

// Environment -> the branch it auto-deploys from.
const BRANCH: Record<string, string> = {
	alpha: "dev-alpha",
	production: "main",
};
// Next to the Neon database (ap-southeast-1).
const REGION = "asia-southeast1-eqsg3a";
// Only web and backend reach the agent, over the private network. Its PORT variable must match.
const AGENT = "EVE_NEXT_PRODUCTION_ORIGIN=http://agent.railway.internal:3000";
// A crash restarts the copy; a deploy gives running requests 30 s to finish.
const SAFE = {
	restart: { policy: "ON_FAILURE", maxRetries: 10 },
	drainingSeconds: 30,
} as const;

export default defineRailway((ctx) => {
	const branch = BRANCH[ctx.environment];
	if (!branch)
		throw new Error(`No branch for environment "${ctx.environment}"`);
	// checkSuites: wait for GitHub CI (.github/workflows/ci.yml) to pass before deploying.
	const source = github("keplar-404/hexlop", { branch, checkSuites: true });

	// The agent's sessions (eve's local Workflow world). One replica only: two would run steps twice.
	const sessions = volume("agent-sessions", { region: REGION, sizeMB: 500 });

	// Shared by backend replicas: rate limits and the job queue (apps/backend/src/redis.ts, jobs.ts).
	// Backend reads it as REDIS_URL = ${{Redis.REDIS_URL}} (set with the CLI, like every variable).
	const cache = redis("Redis", { region: REGION });

	// Railway balances requests across replicas; per-process state is in Redis.
	const backend = service("backend", {
		source,
		build: {
			buildCommand: "true",
			watchPatterns: [
				"apps/backend/**",
				"packages/**",
				"package.json",
				"bun.lock",
			],
		},
		start: "bun apps/backend/src/server.ts",
		healthcheck: "/",
		replicas: { [REGION]: 2 },
		tracing: { enabled: true },
		...SAFE,
	});

	// Opens the files people upload, away from everything with secrets. No public domain:
	// only the backend calls it, and its queue (library_job in Neon) waits when this is full.
	const fileOpener = service("file-opener", {
		source,
		build: {
			builder: "DOCKERFILE",
			dockerfilePath: "apps/file-opener/Dockerfile",
			watchPatterns: ["apps/file-opener/**", "bun.lock"],
		},
		healthcheck: "/",
		replicas: { [REGION]: 1 },
		...SAFE,
	});

	// The eve agent, on its own so a web deploy never stops a running chat. No public domain.
	// One replica: its local Workflow world lives on the volume (never a Postgres world).
	const agent = service("agent", {
		source,
		build: {
			buildCommand: "cd apps/ai-agent && bun run build",
			watchPatterns: [
				"apps/ai-agent/**",
				"skill-library/**",
				"packages/**",
				"package.json",
				"bun.lock",
			],
		},
		start: "cd apps/ai-agent && bun run start --host :: --port 3000",
		healthcheck: "/eve/v1/health",
		healthcheckTimeout: 120,
		replicas: { [REGION]: 1 },
		tracing: { enabled: true },
		...SAFE,
		// Daily: a lost disk loses at most a day of open sessions (chat history itself is in Neon).
		volumeMounts: {
			"/app/apps/ai-agent/.eve/.workflow-data": {
				...sessions,
				backupSchedules: ["DAILY"],
			},
		},
	});

	// Next.js only, nothing on disk: add replicas as traffic grows. Next bakes the agent's address in
	// at build time, so it is set for both build and start.
	const web = service("web", {
		source,
		build: {
			buildCommand: `cd apps/web && ${AGENT} bun run build`,
			watchPatterns: [
				"apps/web/**",
				"skill-library/credits.json",
				"apps/backend/**",
				"packages/**",
				"package.json",
				"bun.lock",
			],
		},
		start: `cd apps/web && ${AGENT} bun run start`,
		healthcheck: "/privacy",
		healthcheckTimeout: 120,
		replicas: { [REGION]: 2 },
		tracing: { enabled: true },
		// Static files only: pages carry a per-request nonce and must never be cached.
		cdn: { enabled: true, htmlCaching: "never" },
		...SAFE,
	});

	// Secrets live in Railway (set with the CLI), never in this file.
	return project("hexlop", {
		variables: { managed: false },
		resources: [backend, fileOpener, agent, web, sessions, cache],
	});
});
