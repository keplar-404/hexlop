<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->


## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.
## Always use CodeGraph

This repo is indexed by CodeGraph (`.codegraph/`). For any code in `apps/` or `packages/`, use the `codegraph_explore` MCP tool first: to find, read, or understand code, and before every edit (it returns the verbatim source plus callers and blast radius). Do not grep, `sed`, or `cat` project source instead.

Use the terminal only for what CodeGraph does not index: `node_modules` (library code and types), config files, docs, and git. If the MCP tool is unavailable, run `codegraph explore "<query>"` in the shell.

## Project context

- `PROJECT.md` — short, current overview (features, folders, done / not done). Read first.
- `docs/docs/README.md` — docs hub; feature details in `docs/docs/features/`.
- Before a review or audit: `docs/docs/audits/settled-findings.md` lists what is by design or already fixed. Don't re-report those.
- Docs can lag the code: verify a listed bug in code before acting on it. Keep `PROJECT.md`, the feature doc and `settled-findings.md` updated in the same change as the code.

## File size: 150 lines max

- Every source file (`.ts`, `.tsx`, `.css`) in `apps/` and `packages/` stays at 150 lines or fewer. CI enforces it (`bun run max-lines`).
- Split by job, not by line count: one component, hook, router or module per file, in a folder named after the feature.
- Before writing a helper, look for one that already exists (`packages/shared`, `apps/web/src/lib`, `apps/ai-agent/agent/lib`) and reuse it. Never copy a block into a second file.
- `.css` files are checked too; `.sh` and `.py` files follow the same limit, though the script doesn't check them.
- Assets of the website (images, SVG, video, sound, fonts, the logo) live in `apps/web/public/`, never in `src/`.
- Exempt: generated code (`drizzle/`), vendored shadcn components (`components/ui/`) and its theme file (`globals.css`), and pure data tables listed in `scripts/max-lines.ts`.

## Code quality

Every change follows these. Being under 150 lines is not enough on its own.

1. **One job per file.** You can say what the file does in one sentence without "and". Database reads, billing, encryption, HTTP routes, hooks and UI each get their own file. Example: `computer-state.ts` (what the computer is), `computer-billing.ts` (charging for it), `computer-power.ts` (turning it off).
2. **Modules point one way.** `apps/*` import `packages/shared`, never the reverse, and no two files import each other. Code used by two apps goes in `packages/shared`; code for one feature stays in that feature's folder.
3. **Don't repeat yourself.** Search before writing. Existing helpers to reuse: `computerRow` / `isMoving` (`computer-state.ts`), `rowsOf` (`db.ts`), `setCapped` (`capped.ts`), `errorOf` and `api` (`apps/web/src/lib/api.ts`), `limited` / `quota` (`apps/backend/src/redis.ts`), `encryptKey` / `decryptKey` (`provider-keys.ts`), `Row` / `Rows` / `SectionHead` (`components/settings/layout.tsx`). A query, check, list or price written twice becomes one shared function or constant.
4. **No legacy code.** Replace, don't add beside. In the same change delete the old version, unused exports, parameters and imports, branches that can't run, and commented-out code. No "old way" kept just in case: git has it.
5. **Simple first.** No option, wrapper or package for a need nobody has yet. Mark a known shortcut with a `ponytail:` comment that says its limit.
6. **Safe at the edges.** Check outside input with zod, take the user from the login (never from the request), and never swallow an error that loses data or money.
7. **Comments say why**, in one or two plain sentences, not what the next line does.
8. **Leave a test** for money, security, access and parsing: one small `*.test.ts` that fails if the rule breaks.

Before saying a change is done:

- Run `bun run check`, `bun run max-lines`, `bun run typecheck` and `bun run test`; report any that fail or were skipped.
- Re-read your own diff against the list above and fix what breaks it.
