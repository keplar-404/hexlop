# Scaling to 100k users

Status: **Configured, not live** (2026-12-23). `.railway/railway.ts` holds the setup; nothing changes on Railway until step 4.

## Go live

1. Whop sandbox: done (Starter $15 monthly variant, `WHOP_STARTER_VARIANT` on `backend`). Real money later: create the same three plans in the live account and replace the `WHOP_*` values, without `WHOP_SANDBOX`. Put them on one product with tax category `software_business`; the pack uses it too (see Tax in `features/credits-billing.md`).
2. Merge to `main`. The code also runs on the old setup (web starts the agent itself), so this is safe alone.
3. Create the empty `agent` service with its variables before anything points at it: `PORT=3000`, and references to web's values (`${{web.NAME}}`) for `COMPOSIO_API_KEY`, `COMPOSIO_WEBHOOK_SECRET`, `DATABASE_URL`, `E2B_API_KEY`, `FIRECRAWL_API_KEY`, `NEON_AUTH_JWKS_URL`, `NODE_ENV`, `OPENROUTER_API_KEY`, `PROVIDER_KEY_SECRET`, `R2_ACCESS_KEY_ID`, `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_SECRET_ACCESS_KEY`, `SENTRY_AGENT_DSN`, `WORKFLOW_LOCAL_BASE_URL`.
4. `railway config plan`, check that nothing is destroyed, then `railway config apply`. The `agent-sessions` disk moves from web to agent, so chat stops for a few minutes: pick a quiet time.
5. Check `/eve/v1/health` on the site, send a chat message, then set a spend limit: `railway usage limit set --target workspace --soft <usd> --hard <usd>` (at the hard limit Railway stops the services).

Undo: apply the previous `railway.ts`.

On Windows run the `railway config` commands from PowerShell: from Git Bash through `timeout` the SDK misreads the CLI version.

## Your own domain

Buy it anywhere (Hostinger is fine) and give it to Cloudflare. Railway's trial allows 1 custom domain; this needs 2 (site and API), so upgrade first.

1. Cloudflare > My Profile > API Tokens > Create Custom Token, for your account and all its zones: Zone Edit, DNS Edit, Zone Settings Edit, Zone WAF Edit, Single Redirect Edit, and Account Settings Read. Set it as `CLOUDFLARE_API_TOKEN` in the terminal only.
2. `bun scripts/domain.ts example.com` shows the plan. Add `--apply` to do it. It stops twice: until Hostinger's nameservers are Cloudflare's, and until Railway has its certificates. Run it again each time until it says Done.
3. Add the domain in Neon Console > Auth > Configuration > Domains, or sign-in fails.
4. Turn `cdn` off for `web` in `.railway/railway.ts`: one CDN is enough.

The `*.up.railway.app` addresses stay on. Webhooks (Whop, Composio, E2B) and `WORKFLOW_LOCAL_BASE_URL` keep using them, so Cloudflare never blocks or times them out (its limit is 125 s). Someone who knows those addresses can go around Cloudflare; the app's own sign-in and limits still apply there.

The script was tested against a fake Cloudflare and Railway (2026-12-23), not yet with a real domain.

## Attacks

| Protection | State |
|---|---|
| Network floods (layer 4 and below) | Always on, by Railway. |
| Under Attack Mode | Off; for a real attack only. It blocks everything that isn't a browser: webhooks, the uptime check, and calls from the site to the API while they are on separate `up.railway.app` addresses. `railway waf under-attack enable --service web --duration 1h`. |
| Railway edge rules | Refused on the trial plan ("not available on your plan"). |
| Cloudflare: managed rules, scanner block, 200 calls per 10 s per address | Set by `scripts/domain.ts`; other rules in the zone stay. SSL mode is "full", not "strict" (Railway warns strict fails while a certificate renews), so Cloudflare does not check Railway's certificate. |
| In the app | Sign-in on every route, per-user limits, signed webhooks, CSP, HTTPS only (HSTS): `security.md`. |

## Next, when needed

| When | What |
|---|---|
| Railway Pro | Monitors for CPU, memory and disk; `railway redis ha convert --service Redis --replicas 2`. Low urgency: limits fall back to memory if Redis is down, but queued jobs wait. |
| Before a launch | A load test against a copy, not production. |
| More than 10 cloud computers on at once | E2B Hobby stops at 10. Pro ($150 a month) allows 100, up to 1,100 with paid add-ons ($500 a month per 500) (e2b.dev/pricing, 2026-12-23). |
| More than about 100 database queries at once | Neon at its smallest size (0.25 CU) runs about 100; 1 CU runs about 405. Raise the autoscaling maximum. |
| One agent copy is full (watch its CPU and memory) | Several agent copies need shared sessions: try `@workflow-worlds/redis` on a test environment with its own Redis. Community package, untested here. Never the Postgres world. |
| `agent_event` gets big (steps already go after 14 days) | Move chats idle for months to R2 (about 36 KB a chat on 2026-12-23). |
| Neon is slow | Autoscaling first, then a read replica. |
