# rag: reading and searching the library's files on Modal

The backend and the agent call this service (`packages/shared/src/rag-client.ts`). It keeps nothing: files come in
by a signed link, results go back, and the library itself lives in Neon and R2. How the whole feature works:
`docs/docs/features/library-rag.md`.

| File | Job |
|---|---|
| `reader/gateway.py` | the only door; Modal checks the key |
| `reader/work.py` | the three long jobs: open, read, embed |
| `reader/locked.py`, `cell.py` | opens and draws files in a sandbox with no network and no access to our account |
| `reader/unpack.py`, `office.py`, `sheets.py`, `texts.py`, `pages.py` | one kind of file each |
| `reader/main_reader.py`, `second_reader.py`, `prompt.py` | the two models that read pages |
| `reader/reading.py`, `checks.py`, `parse.py`, `markup.py` | compare the two and decide what to believe |
| `reader/search.py` | embedding and re-ranking |

## Deploy

1. `cd rag && uv sync`, then log in once: `uv run modal setup`.
2. Set a monthly limit in Modal (Settings > Usage and billing). `max_containers` in the code also caps the GPUs.
3. `MODAL_IMAGE_BUILDER_VERSION=2025.06 uv run modal deploy -m reader.app`. It prints the address of `web`: that is `RAG_URL`.
4. Create a proxy token (Settings > Proxy auth tokens): `MODAL_KEY` (`wk-…`) and `MODAL_SECRET` (`ws-…`).
5. Chat models and the graph: `uv run modal endpoint create --shared --model <id>` for each id in
   `packages/shared/src/models-modal.ts` (without `modal/`). `modal endpoint info <name>` shows the address; put it in
   `MODAL_LLM_URL` with `{name}` in the place of the name. Modal's free credits don't pay for these: add a payment method and set
   the workspace's spend limit above the free credits (Usage and billing), or they answer 429.
6. Put the four in `.env` (and on Railway: backend and agent). The first file is slow: each GPU downloads its model once.

## Test

`uv run pytest` runs without Modal or a GPU: it opens made-up bad files and plays both models. LibreOffice and the
models themselves only run on Modal.
