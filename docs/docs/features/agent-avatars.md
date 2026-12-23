# Agent avatars

Every agent (chat) has an animated face from [open-bot-avatar](https://github.com/DominikScholz/open-bot-avatar) (MIT): one SVG outline plus where the eyes sit.

## Storage

- `chat.avatar` (text, nullable): a ref `g:<gallery id>` or `u:<12-hex id>`, then `.rrggbb`, then optional `.fluffy` / `.glass`. Pattern: `AVATAR_REF` in `packages/shared/src/avatar.ts`. `null` = a shape and color picked from the chat id (`defaultRef`), so old chats cost nothing.
- `user_avatar (user_id, id, definition)`: generated or imported shapes, once per user. `id` = first 12 hex of SHA-256 of the validated JSON, so the same shape is one row and its URL never changes.
- Limits: 2 KB per shape (checked before `validateAvatar`, whose outline analysis is costly on huge paths), 30 per user, 60 saves and 10 generations a day.
- Gallery: the library's 7 examples + 16 gallery shapes ship with the app (`avatar-gallery.ts`).

## API (`apps/backend/src/avatars.ts`, `/api/me/avatars`)

- `GET /` — the user's custom shapes (Shape tab).
- `GET /by-id?ids=a,b` — shapes by id; `cache-control: private, max-age=31536000, immutable`.
- `POST /` `{ definition }` — import; validated server-side.
- `POST /generate` `{ prompt }` — OpenRouter (`google/gemini-3.8-flash`) with the library's generator prompt (`avatar-prompt.ts`); the reply must parse and validate.
- `DELETE /:id`.
- `POST/PATCH /api/chats` accept `avatar`; a `u:` ref must belong to the caller (`ownsAvatar`).

## Web

- `lib/avatar.ts`: `useAvatar(ref, chatId)` resolves gallery → memory → IndexedDB (`avatar:<id>` in `hexlop-chats`) → one batched `by-id` request. `stillUrl` caches still SVGs as data URIs. `setChatAvatars`/`useChatAvatarRef` share refs from the sidebar list.
- `components/bot-avatar.tsx`: still = `<img>` (can't run script): flat faces are SVG data URIs; fluffy and glass faces are painted once off screen with the library's `still` mode and cached as PNG data URIs by shape, color, material, mood and sleep (2026-12-14), so lists show the chosen finish without keeping a WebGL canvas per row. Asleep: painted with eyes and with eyes in the body color; the differing pixels are the eyes, covered with nearby fur and given a closed line. The library paints on animation frames, which a background tab doesn't run: in a hidden tab the paint waits for `visibilitychange` (nothing is mounted meanwhile) and the flat still shows until then. A paint that fails is not cached, so the next render retries; live = `mountAvatar` loaded on demand, fluffy/glass imported only when used. All live avatars share one animation loop and pause off screen or in a hidden tab.
- Live spots: the create/edit dialog preview, the empty chat, and the running turn's Steps row (`thinking` → `working`, `waiting` on an open approval). Everything else is still.
- The create/edit dialog (`features/agents/agent-form.tsx`) has two steps, **1 Look** and **2 Details**, joined by a line that fills; both panes stay mounted (the form reads every field) and slide, the hidden one `inert`.
- `features/agents/avatar-studio.tsx` (step 1): the live avatar, a sideways shape wheel (scroll-snap; side shapes shrink and fade with a CSS scroll-driven animation, `.avatar-wheel` in `globals.css`; the shape that stops in the middle is picked on `scrollend`, only after the user's own scroll), color swatches + any color, finish.

## Measured (dev, 2026-12-12)

Opening the dialog: one 171 ms long task (25 thumbnails + live mount). Color change: none. First glass switch: 78 ms (the very first in a dev session waits for the chunk to compile).

## Groups

- Sidebar group rows use `GroupAvatar`: up to four member faces in a 2x2 grid, name, then member names.
- The group dialog shows each agent's face next to its name.

## Sidebar status lines

- Agent and group rows show "Needs your approval" when interactions are open, else the agent's last reply (`statusSql` in `apps/backend/src/chats.ts`, last `content.completed` text event, 80 chars).
- Routine rows show the last run time (`lastRun`, max `started_at`).
- Groups with no reply yet show their member names (`groups.ts`, own chats only).
- Right panel: a browser-like tab strip (only Start, opened by +, has no tab), the agent peeks over its computer card with a faint halo in its own avatar color, steps as a timeline. The face behind the card shows only the computer's state, never the chat's: asleep when off, `blocked` on a start error, thinking dots while it boots, `waiting` on an open computer approval, `working` while the agent uses it, a 6s `done` after it starts or the agent stops using it, else `idle`, looks straight out, and gets happy on click. Agent memory is edited from the sidebar (right-click → Edit agent).

## Chat and sidebar (2026-12-16)

- A reply's face in the chat looks straight ahead (it doesn't follow the cursor) and acts out the turn. A turn that ended with an error (eve's `failed` status, or the chat's turn error on its last reply) shows `blocked`, never the happy `done`.
- The selected sidebar row glows in that agent's avatar color (a soft wash from the face, a faint rim). A group glows in its first face's color. The glow is the row's last child and stays in the collapsed sidebar, where a group shows its first two faces, shrunk to fit.
