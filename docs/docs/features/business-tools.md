# Business tools: files to apps, business page, records, ready-made jobs

Added 2026-12-31. What a small business needs whatever it does, shared by all of a user's agents and routine runs.

## Files to apps

- In a chat: `file_for_app` (`apps/ai-agent/agent/tools/file_for_app.ts`) hands one of the user's files to Composio and returns the `file` an action takes (email attachment, post picture, upload). 100 a day per user, 50 MB each. Off in event runs and Plan mode.
- In a routine draft: `request_approval` takes `{"hexlop_file": "<file id>"}` where the action wants a file. A bare file id, which models often write, is turned into that mark (`markFiles`). The file is checked when the draft is saved, shown in the draft (website, Telegram, Slack), and handed over only on Approve, so a draft that waited days still works and the file shown is the one sent.
- Both use `packages/shared/src/app-files.ts`. `ownsKey` and `storedFile` guard every file: another user's file or a program is refused.

## Changing a draft before approving

Review → Edit shows the action's real top-level texts (`draftTexts`, `packages/shared/src/draft-text.ts`), not the preview the agent wrote. `POST /api/routines/approvals/:id` takes `edits`; `editDraft` lets only those texts change, never the action, an id or a file. Telegram and Slack can only approve or cancel.

## Business page

- `agent_memory.business` (8,000 characters), beside the memory about the user. Settings > Your business; `GET`/`PUT /api/me/business`; the agent's tool is `profile__business` (always asks, off in unattended runs).
- Every agent reads it at the start of each turn, also in runs and calls. `get_skill` tells the agent to use it wherever a skill asks for a "Business context" or "voice profile".

## Records

- `business_record`: kind, name, status, due day, details. `packages/shared/src/records.ts`, `record-queries.ts` and `record-save.ts`.
- Agent tools: `records` (`find`, `save`; Plan mode only finds) and `delete_records` (always asks, off in unattended runs; a record goes only if the approved name is still its name). A run started by an app event can add records but not change one that is there: it reads outsiders' text with nobody watching. Settings > Records: search, filter by kind, delete. `GET /api/records`, `DELETE /api/records/:id`.
- One record per kind and name (small letters), written in one statement, so two agents saving the same customer don't make two. Max 5,000 per user, 20,000 characters of details each; a full list still takes changes. One `find` gives the agent at most about 40,000 characters and says where to go on.

## Ready-made jobs

The Hire dialog starts from a job (`apps/web/src/features/agents/job-list.ts`): a face, instructions and the library skills to use. A test checks that the skills exist.

## Known limits

- Texts inside lists or objects of an action can't be edited in the draft yet.
- Records can't be edited or exported on the website; ask an agent.
- Tested end to end on 2026-12-31 with real agents, the real scheduler and a real Gmail account (an edited draft sent with a PDF, and a Gmail draft with it from a chat). Not tested: a real social post, and files in Telegram and Slack drafts.
