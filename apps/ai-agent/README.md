# ai-agent

The agent, built on [eve](https://eve.dev/docs): models, tools, approvals, memory and routines.

Run it from the root of the repository, not from here, so it gets the root `.env`:

```sh
bun run dev       # the web app starts the agent
bun run dev:tui   # the agent alone in the terminal, for testing (stop `bun run dev` first)
```

- `agent/agent.ts`: model, reasoning and approval rules. `agent/instructions*`: what the agent is told.
- `agent/channels`: chat, routines and app events. `agent/tools`: one file per tool. `agent/hooks`: saves events, charges credits.
- `agent/schedules`: `routines.ts` (every 15 minutes) and `cleanup.ts` (daily: deletes steps older than 14 days).
- Tests: `bun test`.

In production it runs on Railway (`eve start`), as one copy with a volume for its sessions. Read [AGENTS.md](AGENTS.md) before changing code. More: [PROJECT.md](../../PROJECT.md) and [the agent doc](../../docs/docs/features/agent-core-chat-runtime.md).
