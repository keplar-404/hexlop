# web

The Next.js app: landing page, login, dashboard, chat and settings. It sends `/eve/v1/*` on to the agent and calls the backend directly.

Run it from the root of the repository, not from here, so it gets the root `.env`:

```sh
bun run dev   # web on 3000, backend on 8787, and the agent
```

- `src/app`: pages. `src/components/chat`: the chat. `src/features`: agents, groups, routines, credits and billing. `src/lib`: API client, auth, caches.
- `next.config.ts`: the agent proxy and security headers. `src/proxy.ts`: sign-in check and script policy.
- Tests: `bun test src`.

This is Next.js 16, which differs from older versions: read [AGENTS.md](AGENTS.md) before changing code. More: [PROJECT.md](../../PROJECT.md) and [the chat UI doc](../../docs/docs/features/web-chat-ui-shell.md).
