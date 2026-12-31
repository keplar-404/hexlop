# file-opener: opens the library's files

A small Bun server. It takes a file by a signed link and gives back its text, or its pages as pictures. No models, no database, no
secrets, nothing kept. The backend's queue (`library_job`) stands in front of it: `packages/shared/src/file-opener.ts` asks,
`apps/backend/src/library/steps.ts` decides what next.

| File in `src/` | Job |
|---|---|
| `server.ts` | the door: token, 4 files at once, 503 when full |
| `locked.ts`, `one.ts` | one file in a process of its own: own user, no secrets, no network, 4 minutes |
| `kind.ts`, `open.ts` | what a file really is, and who reads it |
| `draw.ts`, `pdf.ts`, `picture.ts` | pages, photos and pictures inside Office files as JPEG |
| `scan.ts`, `bmp.ts` | TIFF, BMP and HEIC into a PDF browsers can show |
| `text.ts`, `table.ts`, `web-page.ts`, `mail.ts` | text, CSV, web pages, emails |
| `office/` | Word, Excel, PowerPoint (old and new), LibreOffice, RTF, Outlook |

## Packages

PDFium (`@hyzyla/pdfium`, the PDF engine of Chrome), `sharp` (photos, TIFF), `heic-decode` (iPhone photos), `xlsx` (all sheets),
`word-extractor` (`.doc`), `@kenjiuno/msgreader` (`.msg`), `postal-mime` (`.eml`), `papaparse` (CSV), `htmlparser2` (XML and web pages),
`fflate` (ZIP). All MIT, ISC or Apache-2.0, but two they bring along are LGPL-3.0: `libheif-js` and the `libvips` inside sharp. That is
fine as long as we use them unchanged, as packages. `xlsx` comes from its makers' own address: the copy on npm is old and has known holes.

## Run and test

`bun run dev` in the root starts it on port 8790, on Windows too. It needs `OPENER_TOKEN` in `.env`. Its first log line says how well
files are locked away: completely only in the Docker image, which CI builds and tests.

`bun test` starts a server of its own, plays the storage, and asks for real.
