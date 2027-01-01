# Integrations

## Overview

Hexlop integrates with external services for auth, persistence, file storage, computer sandboxes, model inference, web search, and third-party app/connectors.

## Integration Matrix

| Integration | Used by | Purpose | Code/config anchors | Status | Caveats |
|---|---|---|---|---|---|
| Neon Auth | web, backend, ai-agent | User identity, session/JWT/JWKS | `apps/web/src/lib/auth*`, `packages/shared/src/auth.ts`, backend/agent auth checks | Implemented | Auth internals/policies managed by Neon; app has no user table. |
| Neon Postgres | backend, ai-agent, shared | App data persistence | `packages/shared/src/schema.ts`, `apps/backend/src/db`, `apps/backend/drizzle/*` | Implemented | User isolation enforced in app queries. |
| Cloudflare R2 (S3 API) | backend, ai-agent, shared | File/object storage, signed URLs | `packages/shared/src/r2.ts`, `apps/backend/src/files.ts`, `agent/lib/files.ts` | Implemented | Signed links last at most 7 days. No total limit per user; people's uploads are deleted after 120 days. The bucket's CORS must allow the site's address. |
| E2B Desktop | backend, ai-agent, shared | Per-user cloud computer, live view, PTY/commands | `packages/shared/src/computer.ts`, `apps/backend/src/computer.ts`, `apps/backend/src/terminal.ts`, `agent/lib/computer.ts` | Implemented (env-dependent) | Timeout double-run suspected; sandbox lifecycle edge cases; plan/infra limits. |
| OpenRouter | ai-agent, backend (transcribe) | Default model inference, media/transcription routes as configured | `apps/ai-agent/agent/agent.ts`, `agent/lib/media.ts`, `apps/backend/src/transcribe.ts` | Implemented | Model availability/pricing/rate limits external; key required. |
| BYOK providers | web, backend, ai-agent, shared | User-provided model/provider credentials | `apps/backend/src/providers.ts`, `packages/shared/src/providers.ts`, `agent/lib/providers.ts` | Implemented | Secrets sealed; SSRF/URL validation must be careful; DNS-rebinding caveat noted. |
| Composio | backend, ai-agent | Connected apps catalog/actions, custom MCP toolkit hosting | `apps/backend/src/me.ts`, `apps/backend/src/mcp.ts`, `agent/connections/apps.ts`, `agent/tools/use_connector.ts` | Implemented | Project-wide custom toolkit behavior on free plan; external API behavior/rate limits. |
| Firecrawl | ai-agent | Web search (`web_search` replaces eve's built-in; `web_fetch` is eve's) | `agent/tools/web_search.ts` | Implemented (key-dependent) | External API availability/quotas; content untrusted. |
| Whop | backend | Checkout, subscriptions, credit packs | `apps/backend/src/billing/`, `packages/shared/src/billing.ts` | Implemented (sandbox only) | A missing Starter variant turns off only Starter; without the keys or the Standard and Premium variants all billing is off. |
| fal.ai | ai-agent (backend only says if it is on) | Mureka songs, Ideogram, Qwen Image 3.5, Kling, PixVerse | `packages/shared/src/fal-models.ts`, `agent/lib/fal*.ts`, `agent/lib/song/` | Implemented (not tried with a real key) | Our key only, always credits. |
| Redis (Railway) | backend | Rate limits, app cache, job queue | `apps/backend/src/redis.ts`, `jobs.ts` | Implemented (optional) | Falls back to memory and Neon. |
| Telegram | backend, ai-agent | Talk to agents, approve, get routine results | `agent/channels/telegram.ts`, `agent/lib/telegram/`, `apps/backend/src/messengers.ts` | Implemented (not tried with a real bot) | Private chats only. |
| Slack | backend, ai-agent | Agents in a workspace | `agent/channels/slack-inbox.ts`, `slack.ts`, `apps/backend/src/slack-oauth.ts` | Implemented (tried in a real workspace, not live yet) | Organization-wide installs aren't supported. |
| MeetStream | ai-agent | Carries sound and chat in and out of Zoom, Meet, Teams | `agent/lib/meeting/`, `agent/channels/meetings.ts` | Implemented (one short real Google Meet) | Paid by the hour; the talk itself is ours (`lib/voice/`). |
| Sentry | web, backend, ai-agent | Error reports | see PROJECT.md, item 3a | Implemented (optional) | No chat content is sent. |

## Environment Variables (Names Only)

The full list, with who reads each one and which are needed in dev, is the root [`.env.example`](../../../.env.example). On Railway each service has its own variables. Do not document secret values. Main names (tests also read `TEST_DATABASE_URL`, see [../testing/README.md](../testing/README.md)):

- **Neon/Auth/DB:** `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_JWKS_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`
- **Web/API:** `WEB_URL`, `NEXT_PUBLIC_API_URL`, `PORT`, `EVE_URL`
- **Providers/models:** `OPENROUTER_API_KEY`, `OPENROUTER_REALTIME_KEY` (optional), `PROVIDER_KEY_SECRET`, `PROVIDER_KEY_SECRET_PREVIOUS`
- **fal.ai:** `FAL_KEY` (backend, ai-agent; optional: without it its models and the `song` tool are hidden)
- **Library:** `OPENER_URL`, `OPENER_TOKEN` (backend), `OPENER_TOKEN` (file-opener); the models use `OPENROUTER_API_KEY`
- **Storage:** `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`
- **Computer:** `E2B_API_KEY` (read by the E2B SDK), `E2B_WEBHOOK_SECRET`
- **Connectors/search:** `COMPOSIO_API_KEY`, `COMPOSIO_WEBHOOK_SECRET`, `FIRECRAWL_API_KEY`
- **Messaging and meetings:** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET_TOKEN`, `TELEGRAM_BOT_USERNAME`, `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET`, `SLACK_SIGNING_SECRET`, `MEETSTREAM_API_KEY`, `MEETING_BASE_URL` (dev), `MEETSTREAM_API_URL` (tests)
- **Payments:** `WHOP_SANDBOX`, `WHOP_API_KEY`, `WHOP_ACCOUNT_ID`, `WHOP_WEBHOOK_SECRET`, `WHOP_STARTER_VARIANT`, `WHOP_STANDARD_VARIANT`, `WHOP_PREMIUM_VARIANT`
- **Shared state and errors:** `REDIS_URL`, `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AGENT_DSN`
- **Local dev:** `HEXLOP_LOCAL_DEV_AUTH` (set to `1` by `ai-agent`'s `dev:tui` script; enables a local dev auth in `channels/eve.ts`)

Verify exact required sets in app/package env usage before deployment.

## Security Considerations

- **Secrets:** provider keys sealed at rest; never expose raw values to client/logs/docs.
- **SSRF:** MCP and custom provider base URL validation is security-sensitive; lexical checks may miss DNS rebinding.
- **Untrusted content:** web search, connector responses, files, and tool outputs can contain prompt injection.
- **Ownership:** all external resource operations must map back to authenticated user/resource ownership.
- **Least privilege:** terminal/computer/connectors are high-impact; preserve approval/gating behavior.
