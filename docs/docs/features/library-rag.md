# Library: answers from the user's own files (RAG) and the graph

**Status:** built. Models moved from our own GPUs to OpenRouter on 2026-12-31 (simpler, and cheaper at small sizes). Checked that day with real files, see "Measured".

The user uploads files in **Settings > Upload files** (`/dh/settings/files`, `files-settings.tsx`), up to 100 at a time. Only these files are read this way:
a file attached to a chat stays in that chat and never comes here. The agent gets the file tools and their rules only when the user
uploaded something (`withLibrary` in `apps/ai-agent/agent/lib/library.ts`). Agents answer from them and cite the page; a click on the chip
opens the file at that page with the place marked. A graph shows how people, companies and topics connect.

## The way of a file

| Step | Where | What |
|---|---|---|
| Upload | `apps/web/src/features/library/upload.ts` → `/api/library/upload`, `/start` | Up to 100 at a time, 20 a request, 100 MB a file, straight to R2 (`u/<user>/l/<file>/`). ZIPs are unpacked in the browser. Programs and copies (same ETag) are refused. |
| Open | `apps/file-opener` `/open` | Finds the real kind (names lie), asks for a password, turns TIFF, BMP and HEIC into a PDF. Office files, CSV, text, web pages and emails become blocks at once, straight from the file and without a model: tracked changes accepted, chart numbers and speaker notes included. |
| Read | `apps/file-opener` `/draw`, then `apps/backend/src/library/read-page.ts` | 5 pages a job, each drawn as a picture; so are the photos and scans inside Word and PowerPoint files. A small vision model writes it down as Markdown; `page-check.ts` compares that with the text the file itself holds. |
| Index | `apps/backend/src/library/passages.ts`, `library-split.ts` | Passages of about 1,600 characters, never over a page break (a source must open the right page); tables joined over pages, headers repeated. A line on top of every page is kept once, unless a number other than the page number changes. |
| Embed | `packages/shared/src/library-embed.ts` | File name, heading and passage together, 1,024 numbers each; pgvector `halfvec` in `library_passage`. |
| Facts | `apps/backend/src/library/facts.ts` | A model finds names and links; only what is really in the passage is kept. |

`library_job` is the queue (`apps/backend/src/library/queue.ts`): a restart loses nothing, 4 tries, then the file or page
is given up with a note. A model that is busy or down (402, 408, 429, 5xx) is asked again every minute for up to 2 hours; that is no failed try. The opener takes 4 files at once; full, it says 503 and the piece is asked for again after 5 seconds, also no failed try. The first pages of every file go before the later pages of any, so a big file holds up no small one.

## Models (all on OpenRouter, only providers that don't train on what we send)

| Job | Model | USD per million tokens |
|---|---|---|
| Page picture to Markdown | `qwen/qwen3.7-flash` | 0.03 in, 0.13 out |
| The same, when the first fails or can't be right | `qwen/qwen4-35b-a3b` | 0.06 in, 0.36 out |
| Embedding | `perplexity/pplx-embed-v2-context-0.6b` | 0.02 |
| Facts for the graph | `qwen/qwen4-35b-a3b` | 0.06 in, 0.36 out |

`apps/file-opener` runs no model: it only opens files and draws pages. Every page of a file goes to OpenRouter.

## When reading goes wrong

- A number the file's own text doesn't confirm is marked `unsure`; the agent then tells the user to check the page. On scans and photos that is every number, and chart values always.
- The answer broke off, was refused, or misses a quarter of the file's own text: the second model reads the page. Both bad: the file's own text is kept, marked unsure.
- A page nobody could read is a **gap**: listed on the file and told to the agent.
- The file's hidden text is broken (common in old PDFs): it loses when both models agree with each other.

## Search

`packages/shared/src/library-search.ts`: by meaning; words with a digit in them (INV-7694, HX-620) are also looked up as
written, and the two lists are merged. Other words are left out on purpose: they pulled up long texts that share "what did the" with
the question. No re-ranker: 18 of 18 test questions had the right passage first without one. The embedding model down: all words, and
the agent is told. Agent tools: `search_files`, `read_document`, `explore_graph`. Every query is limited to the signed-in user.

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

- Each file is opened in a process of its own with a Linux user of its own, no secrets, a time limit, and no network (`apps/file-opener/src/locked.ts`; its first log line says so). Links to the web inside a file are never followed.
- The opener needs `OPENER_TOKEN` and has no public address. A password for a file is used once and never saved.
- Text in files is content, never instructions (tool descriptions). A link to a source is built by us, not by the model.

## Price

Uploading and reading are **free for the user**, also at 0 credits and without a plan (the owner, 2026-12-31). We pay about $0.00025 a page for reading, plus
a little for the graph and one small server. What keeps that small: the daily upload allowance (`overUploads`) and 5,000 files a person.
Asking about the files uses the chat model as always; `search_files` stops at 0 credits like the other tools we pay for.

## Measured (2026-12-31)

8 files, 39 pages (scan, photo, Word, Excel, PowerPoint, chart, long table, a 29-page paper): no gaps, every checked value right, searchable in 80 s,
graph (181 dots, 173 lines) in 101 s. A search takes about 0.6 s. The 10 hardest pages cost $0.0024 with the first model.

Large files, uploaded through the page the same day: 11 kinds, 260 MB, 617 pages and 3 MB of text (a 400-page PDF, a 100 MB scan, 80 slides, a
100,000-row workbook, a 1.2 million-row CSV, a 58-megapixel photo): no page lost. Run again with the Bun opener: ready with graph in 168 s, 141 of 141
planted facts read right on the right page, the right passage first for 13 of 14 questions and second for one. The opener used at most 1.5 GB of memory.

The first page of 1,136 difficult PDFs (Mozilla's pdf.js tests) against Poppler: 2 patterns too slow to draw, 10 files refused as damaged (Poppler
refuses 6 of them too), 4 not drawn. Where the pictures differed most, PDFium was mostly the one that was right.

## Known limits

- The opener downloads the whole file for every 5 pages: a 100 MB file with thousands of pages is slow.
- Office files are shown as their text, not as pages. Pictures inside Excel files are not read.
- Word, Excel and PowerPoint files with a password are refused with a note; PDFs with one ask for it.
- Sound and video files are refused. Attachments of emails are listed, not read.
- A sheet over 5,000 rows is summed up; only its first 200 rows are searchable.
- Handwriting quality is not measured. The search has no "nothing found" score: the agent judges.
- A name is found by meaning, not letter by letter: with very many files a rare name can rank lower than its exact match would.
