# Hexlop

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs) ![Bun](https://img.shields.io/badge/Bun-1.4-000?logo=bun) ![Hono](https://img.shields.io/badge/Hono-API-E36002?logo=hono) ![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white) [![License](https://img.shields.io/badge/License-Apache_2.0-blue)](LICENSE)

Hexlop is a personal team of AI agents. You sign in to an Admin agent, create named agents (each a chat with its own instructions and memory), and group them into teams the Admin runs. Agents search the web, remember you and work on your cloud computer. Your chats and the agents' memory are saved to your account.

## Features

- **Chat with saved history.** Conversations stream live, resume after a reload, and appear in the sidebar. You can delete them from the sidebar.
- **Model and reasoning picker.** Models come through OpenRouter (default: Claude Haiku 5.5), and the reasoning effort is set per model. Chatting needs a paid plan or bought credits.
- **Your own model providers.** In **Settings → Model providers**, add your own credentials for 57 providers (OpenAI, Anthropic, Google, xAI, Perplexity, Bedrock, Vertex, Azure, Groq, …) or any OpenAI-compatible https endpoint; their models join the picker, billed to you by that provider. Using your own key needs a paid plan. Secrets are stored encrypted (`PROVIDER_KEY_SECRET`, the same in `apps/backend` and `apps/ai-agent`) and never sent back to the browser; to rotate it, move the old value to `PROVIDER_KEY_SECRET_PREVIOUS`, set a new one, then run `bun run providers:reseal` in `apps/backend`. The provider and model list is a [models.dev](https://models.dev) snapshot: `bun run providers:sync` in `packages/shared` refreshes it.
- **Three modes:**
  - **Ask:** the agent asks you before each action that changes something.
  - **Plan:** the agent only plans and can only search the web.
  - **Full:** the agent acts without asking, except risky actions in your apps (send, delete, pay…), which always ask.
- **Web search** with cited sources (Firecrawl).
- **Memory you control.** The agent saves your preferences and lasting facts on its own and uses them in every chat. You can view and edit them in **Settings → Memory**. Memory is stored in Postgres, so it follows your account to any device.
- **Your apps.** 2,500+ apps through Composio (Gmail, Sheets, Slack, ...) and your own MCP servers, picked with `@`.
- **Skills.** Upload a folder or zip and call it with `/`.
- **Cloud computer.** Each user gets an E2B desktop with a live view, browser, shell and terminal.
- **Files.** Attachments (up to 100 MB each, kept 120 days) and agent outputs stored in Cloudflare R2. PDF, Word, Excel, PowerPoint, images, sound and video open next to the chat, drawn in your browser.
- **File tools.** Agents take pictures out of documents and screenshots, split long images and PDFs, and convert, compress, merge, lock or zip files, on your own cloud computer.
- **Media.** Image, speech, music and video generation; voice typing.
- **Helpers.** An agent can hand a task to a helper (a copy of itself): 1 at a time in a normal chat, up to 10 at once in the Admin chat and in groups.
- **Agent groups.** Make a group chat of up to 10 of your chat agents, hosted by your Admin agent (**Groups** in the sidebar). It looks and works like a normal chat. Write `@name` or `@everyone` to talk to members, or just ask the Admin, who hands tasks out and passes messages between members. Every reply shows who said it, and each member keeps its memory of the group. Limits per message: 15 hand-offs in all, 10 to any one member. Edit a group to rename it or add and remove agents; `/clear` wipes its history; deleting it removes its sessions, events and files. See [docs/docs/features/agent-groups.md](docs/docs/features/agent-groups.md).
- **Transparent steps.** The agent's reasoning and every tool call, with its input and output, can be expanded in the chat. They are kept for 14 days; messages, replies and the agents' files stay.
- **Routines.** Each agent can run jobs on a schedule (once, daily, weekdays, weekly, monthly) or when something happens in a connected app (a new email, a GitHub issue, a Stripe payment…). Runs show in the agent's chat and in the right panel's **Routines** tab: a list with status and a 14-day sparkline, a detail view with stats, a runs chart (day, week, month, year or a date range) and a run timeline, and an edit view. Anything that sends, posts or deletes waits as a draft for your approval. See [docs/docs/features/routines-scheduling.md](docs/docs/features/routines-scheduling.md).
- **Right panel.** A fixed-width side panel next to the chat with browser-style tabs (Computer, Files, Terminal, Routines, Run, opened files): scroll, drag to reorder, middle-click or × to close; **+** opens the start page.

- **Plans and credits.** Starter $15 (15,000 credits a month), Standard $25 (31,250), Premium $95 (133,000), and a pack of 8,000 credits for $10 that never expires. There is no free plan. Payments go through Whop (sandbox only so far). See [docs/docs/features/credits-billing.md](docs/docs/features/credits-billing.md).

## Architecture

| Path | Role | Stack |
| --- | --- | --- |
| `apps/web` | UI: login, dashboard, chat. Proxies `/eve/v1/*` to the agent. | Next.js 16, React 19, Tailwind 4, shadcn/ui |
| `apps/backend` | API: chats, files, routines, billing, per-user rate limits. | Hono on Bun, Drizzle, Neon Postgres, Redis (optional) |
| `apps/ai-agent` | The agent: models, tools, approvals, memory, durable sessions. | eve, OpenRouter, Firecrawl |
| `packages/shared` | Code both servers use: schema, token check, models, credits, files, the cloud computer. | jose, Drizzle |

Sign-in uses **Neon Auth** (Managed Better Auth). The browser sends a short-lived token as `Authorization: Bearer`. The backend and the agent each check it against Neon's public keys, and every query is scoped to that user.

## Getting started

**Prerequisites:** Bun 1.4, a Neon project with Postgres and Neon Auth enabled (Console → Auth), and an OpenRouter API key.

**Environment.** One `.env` file in the root serves every app: `cp .env.example .env` and fill it in. Run commands from the root so they pick it up, and don't make `.env` files inside `apps/`.

The dev server needs only the variables marked `[dev]`: the Neon addresses and auth URLs, `OPENROUTER_API_KEY`, `PROVIDER_KEY_SECRET` and `NEON_AUTH_COOKIE_SECRET`. The ones marked `[opt]` (Composio, E2B, R2, Firecrawl, Whop, Redis, Sentry) can stay empty; only that feature is off (apps, cloud computer, file uploads, web search, payments; without Redis, rate limits are per process).

```sh
bun install
bun run db:migrate   # app tables
bun run dev
```

Open http://localhost:3000. The web app runs on port 3000, the backend on 8787, and the agent is started by the web app in development.

## Development

```sh
bun run test               # unit tests (shared, backend, agent, web)
bun run typecheck          # every package
bunx biome check --write . # lint and format
bun run max-lines          # source files stay at 150 lines or fewer
```

CI runs all four on every pull request. Tests that need a database skip themselves unless `TEST_DATABASE_URL` is set (use a throwaway one).

## Deployment

The app runs on Railway. A push to `main` runs CI, then the database migrations, then the deploy. Railway has no `.env` file: each service has its own variables. The setup is in `.railway/railway.ts`; [docs/docs/architecture/scaling.md](docs/docs/architecture/scaling.md) covers what is live, the next steps and moving to your own domain.

See [PROJECT.md](PROJECT.md) for the detailed layout, current status and known limitations.

## Your data

Hexlop does not sell user data, show ads or use user data to train AI models. Calls on the platform's OpenRouter key are limited to providers that don't collect prompts for training (`NO_TRAINING` in `packages/shared/src/models.ts`). The hosted service's policies are at `/privacy`, `/terms`, `/acceptable-use` and `/cookies`. If you run your own copy, you are responsible for your users' data: write your own policies and change the contact address in `apps/web/src/lib/contact.ts`.

## License

Hexlop is open source under the [Apache License 2.0](LICENSE): you may use, change and share it, also for business, if you keep the license and [NOTICE](NOTICE). Contributions are accepted under the same license. Parts made by others keep their own licenses ([THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)). The license does not cover the Hexlop name and logo.

The software comes as it is, without warranty. Found a security problem? Please don't open a public issue: write to the address on the site's privacy page.
