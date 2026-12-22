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

export default defineRailway((ctx) => {
	const branch = BRANCH[ctx.environment];
	if (!branch)
		throw new Error(`No branch for environment "${ctx.environment}"`);
	// checkSuites: wait for GitHub CI (.github/workflows/ci.yml) to pass before deploying.
	const source = github("keplar-404/k4-bot", { branch, checkSuites: true });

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
	});

	// `next start` also runs the built agent (eve/next), so build the agent first.
	// One replica: the agent's local Workflow world lives on its volume (never a Postgres world).
	const web = service("web", {
		source,
		build: {
			buildCommand:
				"cd apps/ai-agent && bun run build && cd ../web && bun run build",
			watchPatterns: [
				"apps/web/**",
				"apps/ai-agent/**",
				"packages/**",
				"package.json",
				"bun.lock",
			],
		},
		start: "cd apps/web && bun run start",
		healthcheck: "/eve/v1/health",
		healthcheckTimeout: 120,
		replicas: { [REGION]: 1 },
		// Daily: a lost disk loses at most a day of open sessions (chat history itself is in Neon).
		volumeMounts: {
			"/app/apps/ai-agent/.eve/.workflow-data": {
				...sessions,
				backupSchedules: ["DAILY"],
			},
		},
	});

	// Secrets live in Railway (set with the CLI), never in this file.
	return project("k4", {
		variables: { managed: false },
		resources: [backend, web, sessions, cache],
	});
});
