# Vercel deploy: open issues (2026-12-21)

A first deploy of the monorepo to Vercel (two projects, Git auto-deploy from `dev-deploy`) was tested and then
deleted. This lists what worked, what was fixed in the code, and what is still open.

## Setup that worked

| Project | Root | Notes |
|---|---|---|
| web | `apps/web` | Next.js; the eve agent is built inside it by `withEve` from `eve/next` (`eveRoot: "../ai-agent"`). `/eve/v1/health` answered `ready` on Vercel Workflow. |
| backend | `apps/backend` | Bun runtime (Beta): `vercel.json` with `bunVersion: "1.4.x"`, and the project's framework set to `bun` by hand. |

- Both projects were created with `vercel api` (`POST /v11/projects` with `rootDirectory` and `gitRepository`), production branch set with `PATCH /v9/projects/<name>/branch`.
- Env vars were copied from `apps/backend/.env` (backend) and `apps/ai-agent/.env` + `apps/web/.env` (web) with `POST /v10/projects/<name>/env?upsert=true`, one variable per call (a JSON array body was refused as "Invalid JSON"). URL vars were replaced: `WEB_URL`, `BETTER_AUTH_URL` (backend) and `BACKEND_URL`, `NEXT_PUBLIC_API_URL` (web).
- Neon Auth: the web domain had to be added under Neon console → project → Better Auth → Configure → Domains (sign-in answered `403 INVALID_CALLBACKURL` before). `https://hexlop-web.vercel.app` is still on that list; remove it or replace it with the real domain.
- With Git Bash, `vercel api` paths need `MSYS_NO_PATHCONV=1`, or `/v9/...` becomes a Windows path.

## Fixed in the code (on this branch)

1. **Turbo hid Vercel's env vars from the build** (strict env mode): the web build failed with `Missing required config: cookies.secret`. Fixed: `turbo.json` `tasks.build.env` lists the app's variables.
2. **Bun types not found** in Vercel's TypeScript 7 step (`TS2688 'bun'`): the backend now depends on `bun-types` directly and `tsconfig.json` uses `"types": ["bun-types"]`.
3. **Bun preset not detected**: it looks for `bun.lock` in the project root, and the monorepo's is at the repo root. Worked around by setting the project's framework to `bun`.
4. **Backend crashed on every request** (`Cannot access 'fields' before initialization`): `routines.ts` and `routine-triggers.ts` imported each other; Vercel's per-file build ran them in the wrong order. Fixed: the form schema lives in `apps/backend/src/routine-fields.ts`. No other import cycles in `apps/backend/src`.
5. **Hono's Bun WebSocket helper used the wrong server object**: `getBunServer` reads `env.server` when env has a `server` key, and Vercel's object has one that isn't the Bun server (`server.upgrade is not a function`). Fixed in `src/index.ts`: `fetch: (request, server) => app.fetch(request, { server })`. Deployed but **not yet verified**: the test was stopped before the terminal was opened again.

## Still open

1. **Terminal on Vercel not verified.** After fix 5, open the Terminal tab on the deployed site and run a command. Vercel also closes a WebSocket at the function's max duration; the terminal then shows "disconnected: reopen the tab". Add an automatic reconnect (Vercel's WebSocket docs show one).
2. **Which entry Vercel runs.** Vercel served `src/index.ts`'s default export, not `src/server.ts`'s `Bun.serve()` (a debug log in `server.ts` never printed). `src/server.ts` is kept as the preset's documented entry; confirm which one the build uses and remove the other.
3. **Computer and image not tested live.** The chat was in Ask mode, so `computer_*` and media need the user's approval; the test stopped there. To test: approve the steps, then check the ledger for a "computer" row with "Ns on the computer" (per-second billing) and a "media" row.
4. **Per-second computer billing after a pause runs in a `setTimeout` (5 s)** in `pauseComputer`. On serverless the function can stop before it fires. The plan page and the next start bill it anyway; an E2B lifecycle webhook would bill at once.
5. **E2B lifecycle webhook not set up**: needs a public backend URL, a route that verifies E2B's signature and calls `billComputer`, and registering the webhook (`POST /events/webhooks`).
6. **Whop webhook not moved**: still points at the old tunnel. Point it at `https://<backend>/api/billing/webhook`, keep the API version pinned to `2026-11-13-1`, keep the same signing secret.
7. **Live view can wake the computer**: a 10-minute run (600 s, 101 credits) was billed after the earlier local test, while the Computer panel still showed "Live" with a running timer after the agent had turned the computer off. Check that the panel drops its stream when the computer is turned off, so it doesn't resume (and bill) it.
8. **Model default on the deployed site is "Free router"** (0 credits); the local session used DeepSeek V4.1 Flash. Decide the default.
9. **Serverless limits from PROJECT.md** still apply: mid-turn rows held in memory can be lost when a function stops; the in-memory rate limits and caches are per instance.
10. **Vercel login asked for 2FA** on the account owner ("The account owner must enable 2FA in a browser"). Turn it on before the next deploy.

## Deleted

- Vercel projects `hexlop-web` and `hexlop-backend` (deployments, domains and env vars with them).
- Kept: branch `dev-deploy` on GitHub (the deploy branch), the Neon trusted domain above.
