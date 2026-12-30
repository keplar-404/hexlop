# Library: answers from the user's own files (RAG) and the graph

**Status:** built and deployed to Modal 2026-12-30; real files are read, embedded and found there. **The facts for the graph wait**: Modal
refuses the shared Qwen4 endpoint until the workspace's spend limit is above its free credits (until then a file shows only itself).

The user uploads files in **Settings > Upload files** (`/dh/settings/files`, `files-settings.tsx`), up to 100 at a time. Only these files are read this way:
a file attached to a chat stays in that chat and never comes here. The agent gets the file tools and their rules only when the user
uploaded something (`withLibrary` in `apps/ai-agent/agent/lib/library.ts`). Agents answer from them and cite the page; a click on the chip
opens the file at that page with the place marked. A graph shows how people, companies and topics connect.

## The way of a file

| Step | Where | What |
|---|---|---|
| Upload | `apps/web/src/features/library/upload.ts` → `/api/library/upload`, `/start` | Up to 100 at a time, 20 a request, 100 MB a file, straight to R2 (`u/<user>/l/<file>/`). ZIPs are unpacked in the browser. Programs and copies (same ETag) are refused. |
| Open | Modal `unpack_file` | Finds the real kind (names lie), asks for a password, turns Office, TIFF and HEIC into a PDF, accepts tracked changes. Excel, CSV, text, web pages and emails become blocks at once. |
| Read | Modal `read_work`, 10 pages a job | Each page is a picture. The main model reads it; the page's own text checks it. No own text, or a mismatch: a second model reads it too. |
| Index | `apps/backend/src/library/passages.ts`, `library-split.ts` | Passages of about 1,600 characters; tables joined over pages, headers repeated. |
| Embed | Modal `Embedder` | 1,024 numbers a passage, each knowing its neighbours; pgvector `halfvec` in `library_passage`. |
| Facts | `apps/backend/src/library/facts.ts` | A model finds names and links; only what is really in the passage is kept. |

`library_job` is the queue (`apps/backend/src/library/queue.ts`): a restart loses nothing, 4 tries, then the file or page
is given up with a note. A facts model that is busy (429) is asked again every minute, for up to 2 hours. Out of credits: the file waits and **Continue** goes on.

## Models (all on our own Modal; exact versions in `rag/reader/base.py`)

| Job | Model |
|---|---|
| Main reader | Infinity-Parser3-Preview, 2B, Apache 2.0 |
| Second reader, charts, stamps | PaddleOCR-VL-1.8, 0.9B, Apache 2.0 |
| Embedding | pplx-embed-v2-context-0.6b, MIT |
| Re-ranking | Nemotron-3.5-Rerank-1B, OpenMDW-1.1 |
| Facts | Qwen4-35B-A3B, Modal's shared endpoint |

Only the passages an answer needs go to the chat model.

## When reading goes wrong

- A number only one of the two saw is marked `unsure`; the agent then tells the user to check the page. Chart values are always unsure.
- A page nobody could read is a **gap**: listed on the file, told to the agent, not charged.
- The file's hidden text is broken (common in old PDFs): it loses when both models agree with each other.

## Search

`packages/shared/src/library-search.ts`: by meaning and by exact words at once, merged, then re-ranked. Modal down or
asleep for 45 s: words only, and the agent is told. Agent tools: `search_files`, `read_document`, `explore_graph`.
Every query is limited to the signed-in user.

## Graph

What it is for: a person sees who and what their files talk about and how it connects across files (which contracts name
this company, who works with whom), clicks a dot to read the exact places, and presses **Ask your agent** to put a question
about it in the chat. The agent uses the same graph: `search_files` adds `related` facts about the people and things in its
best results, from other files first (`factsNear`), `explore_graph` looks one thing up or finds how two connect.

The **Graph** tab of the right panel (`graph-view.tsx`), with a full-screen pop-up (`graph-dialog.tsx`); a file's page opens
its own graph. Colors are kinds, squares are files, a click in the legend hides a kind. A line in color is a fact; a faint one
only says the file mentions it. `graph-draw.ts` draws (`graph-paint.ts` dots and names, `graph-forces.ts` movement,
`graph-fit.ts` zoom, `graph-pick.ts` which dot the mouse is on: by place, because Brave changes the colors a canvas is read by), `graph-filter.ts` decides what is shown. At most 3,000 things at once.

## Safety

- Each file is opened in a Modal Sandbox of its own, with no network and no access to our Modal account (`rag/reader/locked.py`).
- The door needs a Modal proxy token. A password for a file is used once and never saved.
- Text in files is content, never instructions (tool descriptions). A link to a source is built by us, not by the model.

## Price

1 credit a page read (`PAGE_CREDITS` in `work.ts`), **an estimate, and too low for small uploads**. Measured 2026-12-30 (L4, $0.74 an hour): the main reader takes 1 to 4 s a page when
warm and about a minute to start; 8 files with 39 pages took 282 s in all; the second reader got 6 pictures of a 29-page paper. Files that are text already are charged by their length. Searching costs nothing extra.

## Known limits

- Sound and video files are refused. Attachments of emails are listed, not read. Speaker notes of slides are not read.
- A sheet over 5,000 rows is summed up; only its first 200 rows are searchable.
- Handwriting quality is not measured. The search has no "nothing found" score: the agent judges.
- The first question after a quiet time waits for the GPU to start.
