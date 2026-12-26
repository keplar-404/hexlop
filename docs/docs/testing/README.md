# Testing

**Current state (verified 2026-12-23):** unit tests run with `bun test`.

```sh
bun run test   # shared, backend, ai-agent, web; loads the root .env
```

- Every package has a `test` script (`bun test`). CI runs them on every pull request, with no secrets.
- Test files:
  - `packages/shared/src/*.test.ts`: auth, avatar, credits, files, groups, math, mcp, memory, models, provider-check, providers, r2, rate-limit, replay, routines, skills, time.
  - `apps/backend/src/computer-webhook.test.ts` and `apps/backend/test/`: app, redis and whop-plans run anywhere. routes, routes-more, billing, billing-refunds, payments, payments-balance, computer-holds, chat-steps, messengers and slack need `TEST_DATABASE_URL` (a throwaway Postgres, never production) and skip without it. Two tests in `redis.test.ts` also need `REDIS_URL`.
  - `apps/ai-agent/test/`: chat-memory, exfil, group-rules, helpers, mode, owner, meeting, open-interaction, persist, providers, routine-events, stopped, telegram, telegram-format; and `agent/hooks/credits.test.ts`.
  - `apps/web/src/components/chat/`: followNew, live-messages, split-turn, start-order.
- Evals (`apps/ai-agent/evals/`, 2026-12-26): `bun run eval` in `apps/ai-agent` asks a real, cheap model and checks what it did: searches the web, uses the computer's app tool, asks before acting, only reads in Plan mode, uses no needless tools. Tools give fixed answers, so a run costs about $0.001. Not in CI: it needs the OpenRouter key.

Other checks, all in CI: `bunx biome ci .`, `bun run typecheck` (every package) and `bun run max-lines`.

Coverage is thin (see [../audits/README.md](../audits/README.md)). Older testing docs in [../archive/testing/](../archive/testing/) describe an earlier setup and are not current.
