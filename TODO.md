# Telegram, evals, Slack, meeting agent (started 2026-12-26)

A box is ticked only after the step was tested. What the test showed is written next to it.
"Needs you" marks what can't be finished without an account or key only the owner can make.

## 0. Understand first
- [x] Agent, backend, web and shared code these features touch
- [x] eve's docs: Telegram, Slack, Recall, evals, custom channels, hooks
- [x] Settled findings and security doc
- [x] This list, rewritten with real steps

## 1. Telegram (one conversation per agent, the same one the website shows)
- [x] Table for linked accounts, one-time link codes (10 minutes, used once): used twice, guessed and expired codes are refused (`apps/backend/test/messengers.test.ts`)
- [x] Settings > Messaging: connect, shows who is linked, disconnect: seen in Chrome: not linked, linked, failed to load; a real link code was made
- [x] Webhook: checks Telegram's secret, ignores repeats and group chats: wrong secret 401, group ignored, same update twice answered once
- [x] Message goes to the picked agent (Admin first); "Name: message" reaches another one: both answered; a dead or cleared session starts a new one
- [x] Replies in Telegram formatting, long ones split: `apps/ai-agent/test/telegram-format.test.ts`
- [x] Approve / Deny and question buttons; typed answers: an agent was really deleted by button; old, forged and strangers' buttons refused
- [x] Files in (photo, document) and out (shared files, visual replay page): photo stored in the chat, replay page arrived; a file shared from the computer was not tried
- [x] Voice notes become text (2026-12-28), also "Name, do this" to reach another agent
- [x] Routine results and routine drafts (Approve / Cancel) pushed to the phone: a routine made and run by message; its draft approved once, second press refused
- [x] Commands: /agents /mode /model /stop /usage /help /disconnect: all but /help sent and answered (/help is the text shown after linking)
- [x] Dev script (no public address needed) and production setup script: both ran against a stand-in Telegram
- [x] Real bot (2026-12-28, @BotFather test bot, app on this computer): linking, every command but /disconnect, the /model menu, chat and web search, photo, text file, damaged PDF, program refused, voice note, Approve and Deny (an old button does nothing), a file made on the computer, a routine result and its draft. Typed by hand: linking, chat, image. The rest was sent to the app signed like Telegram's, and the bot's real answers were read back
- [x] Approvals and limits (2026-12-28, real bot): question, sign-in page with Skip it and Done, Gmail approval denied, routine draft, app event with a hostile email, 45 messages at once (30 answered, 1 warning), stranger, group, wrong secret
- [x] Production bot (2026-12-28): @HexlopAppBot on the live site; linked by the owner, messages arrive

## 2. Evals
- [x] Config and sign-in for a test user, cheap model only: `bun run eval` in `apps/ai-agent`; signs in as this computer, only while the evals run; tools give fixed answers, so no computer or search is paid for
- [x] Web search, computer goes through its app tool, approval asked, Plan mode reads only, no needless tools: one file each in `apps/ai-agent/evals/`
- [x] Run them and write down the results: 2026-12-26, DeepSeek V4.1 Flash, low: 5 of 5 pass, 17 s, about $0.001. With the Ask and Plan rules broken on purpose, both of their evals fail

## 3. Slack (tested with a stand-in Slack, then in a real workspace)
- [x] Install to a workspace; each person links their own Hexlop account: only the person who started can finish, once; the token is stored encrypted (`apps/backend/test/slack.test.ts`). A bug where coming back from Slack did nothing was found in Chrome and fixed
- [x] Mention or direct message runs that person's agent, replies in the thread: both answered; a stranger gets a link hint; a second person in the thread is refused
- [x] Only the person who asked can approve: someone else's Approve did nothing, the owner's Approve and Deny worked
- [x] Files both ways; a forged request gets 401; removing the app deletes its token
- [x] Real workspace (2026-12-28, app "Hexlop Test", app on this computer): Connect Slack, private message, mention in a channel, `Name: message`, follow-up in a thread, Approve and Deny, card from a channel goes to the private messages, question with choices, a file from the computer, a CSV and a picture sent in
- [x] Everything Telegram has (2026-12-28, same workspace): private messages in the website's conversation, `/hexlop` with all seven commands, mode and model menus, approval buttons, files both ways, a voice clip, a routine result, stop, the hint after disconnecting; channels still work beside it. Not tried for real: Approve and Cancel on a routine draft, meeting notes
- [x] A real second person in the workspace (2026-12-28, no Hexlop account): sees no buttons in the owner's thread, "approve it" there and a private message only get a link hint.
- [x] Two people with their own Hexlop accounts in one workspace (2026-12-28): 0 credits gets a clear message, each pays from their own balance, neither can see, approve or write in the other's thread, the other's chat is "not found" on the website and in the API, disconnecting one leaves the other working
- [ ] A new user's agent lists OrgX and SentFromAI as connected: Composio calls its login-free tools "active" (harmless, confusing)
- [x] Production Slack app "Hexlop" (2026-12-28): address verified, public distribution on, connected by the owner, answered a message. A new domain needs its address changed in the app, `WEB_URL`, and `scripts/telegram.ts` run again

## 4. Meeting agent: Zoom, Meet, Teams, through MeetStream (tested with a stand-in meeting, a real voice model and real sockets)
- [x] Joins from a link, now or later; the same link twice at once sends one bot
- [x] Talks live: answers after about 2 s (3.5 s with a search or hand-over), stops when cut into, answers the meeting chat, leaves after goodbye
- [x] Does other work meanwhile: the job runs in the owner's chat and waits for the owner's OK while the call goes on
- [x] Notes, transcript and recording link afterwards; paid once for the real time
- [x] Real Google Meet, 3 minutes with one person (2026-12-26): let in, both sides heard, the speaker's name known, no echo of its own voice, a message from the owner's side spoken, left by itself, transcript, notes, recording, paid once (40 credits for the bot, 44 for voice and words)
- [x] It dodged questions and pushed the brief's subject: new rules, checked on that call's recorded sentences
- [x] Like Rakazo's bot: notes-only mode, a model decides who is spoken to in a group, booking from a calendar routine, who was there. Tested in a stand-in group call in both modes at once: 4 of 4 right, notes mode sent nothing
- [x] Fixed: the number of people told before the talk started was lost, so in a group it thought it was alone
- [x] Second real Google Meet (2026-12-28, two people, 3 minutes): let in, cut off when spoken over, both names known, stayed silent while the two talked to each other, left by itself, notes in the chat, paid once (41 credits for the bot, 21 for voice and words). Found and fixed: Bengali written down wrongly, no recording link in the notes
- [x] Third real Google Meet (2026-12-28, one person, 5 minutes): web search, sums, a job handed over, stops when spoken over, leaves after goodbye, notes with the recording link, paid once (59 credits for the bot, 155 for voice, words and search)
- [x] Approvals and notes of a meeting come to Telegram, Slack and the open website chat within about a second of each other (2026-12-28, a stand-in job, answered in Slack)
- [x] Three more real Google Meets, with recorded sentences as the microphone (2026-12-28): small talk, search, a story at once, the time, a job with its details, the meeting chat answered aloud and in writing, the line cut twice, a group of three (silent for "Bob", answers "Keplar"), leaves after goodbye and a minute after everyone is gone. Silence before an answer: 1.7 to 2.0 s with one person, 3.3 to 4.3 s in a group
- [x] Slack: a routine's email draft approved and cancelled there; a stranger's and another member's press on the owner's button did nothing
- [x] All 9 evals pass (2026-12-28)
- [x] Calendar routine with a real Google Calendar (2026-12-28): booked the event, moved the booking when the event moved, left another meeting alone, knocked at the minute, only listened, notes and recording link after, 29 credits. Found and fixed: a called-off booking got "nobody was there" notes
- [ ] The small voice model misheard "I am doing great" as bad news in 8 of 8 tries; the full one got it right 3 of 3 at 16 times the price ($0.0124 an answer). The owner decides
- [x] Real Zoom call with the owner's own voice (2026-12-28, 3 minutes): heard and answered in about 2 s, web search while talking, left at goodbye, 40 credits for the bot. A room whose host never started it: gave up after 10 minutes and said why. Found and fixed: it answered its own chat messages without end. Open: five short sentences in a row got no answer for 25 s
- [x] Two people's voices in one Google Meet call (2026-12-28, two computer voices, 4 minutes): silent while they talked to each other, answered only when named, told their roles apart in the answer and the notes, left at goodbye, 37 credits
- [ ] Not tested, the owner's choice (2026-12-28), try when there is a chance:
  - Microsoft Teams: kept, it runs on the same code as Google Meet and Zoom, but no real Teams call was made
  - a long meeting (the longest so far was a few minutes)
  - other languages in a call, such as Bangla
  - voice typing in Safari (nobody here has Safari)
  - why the Zoom call once gave no answer for 25 s

## 4b. Call your agent from the website (2026-12-28)
- [x] Five test calls in a real browser with a computer voice: heard, answered about 1.6 s after the last word (the "Let's see." clips before ordinary answers are gone: they sounded fake), cut off when spoken over, web search, a file made and told, goodbye ends it, mute, small bar, phone width, transcript card. Found and fixed: a failed job was started again 3 times, "talk soon" didn't hang up
- [ ] A person's own voice through real speakers (does it hear itself?), Firefox, Safari, a real phone
- [ ] On the live site: only checked that it passes such connections on
- [ ] Real-time voice (Gemini Live 1): built, off without `OPENROUTER_REALTIME_KEY`. Seen: when the line is refused the call goes on with the old voice. Still to do: add OpenRouter credits, test a whole call, set a new key on Railway; remove it if it isn't better

## 5. Finish
- [x] check, max-lines, typecheck, test: all pass 2026-12-26. 49 backend tests are skipped without a test database; the 12 that cover these changes were run and pass
- [x] PROJECT.md, feature docs, settled findings, privacy page, .env.example

## 6. Own meeting bot, without Recall.ai (asked 2026-12-26)
- [x] Trial: a clean E2B computer has Chrome, a virtual microphone and speaker, and ffmpeg. As a guest, Google Meet refused it ("You can't join this video call") and never asked the host, although the meeting let anyone with the link ask. Google says on that page that it checks for bots; we don't work around that
- [x] Read Vexa's code (Apache 2.0): its meeting bot is one container (`vexaai/vexa-bot`) that needs only Redis, so the rest of Vexa isn't needed. It starts on E2B (trial image `vexa-trial`, 2 CPU / 4 GB). Free speech to text on the same CPU: 11 s of speech in 2.5 s (base.en), 4.3 s (small.en), with no meeting running beside it
- [x] That bot with its browser disguise removed: Google Meet refused all 3 guest tries (HTTP 403). Not yet tried: a signed-in account, hearing, speaking and chat in a real meeting, Zoom, Teams
- [x] Every guest step done in order (Continue as guest, name, "Ask to join"; microphone allowed beforehand, fake device), once from the owner's PC and once from E2B: both reached "Ask to join", then Google refused both (HTTP 403 on `CreateMeetingDevice`). So it is not only the cloud. Not checked: whether a person joining by hand gets in, and whether the host was in the call
- [x] Composio: its Google Meet connection can create meetings and change their settings (default scopes); it is not a browser login. Not tested: whether an "Open" meeting lets a guest bot in
- [x] The owner's own test: the Vexa bot got into Google Meet as a guest ("Visitor") and was admitted. Our bot without a disguise, same meeting: refused at "Ask to join" from the PC and from E2B (1 valid try each; not known if the host was still in the call). Two tries with the microphone off got stuck in the test script and count for nothing. Likely cause, not proven: Vexa's disguise
- Decided: users will not be asked to make a spare Google account
- [x] Owner's choice: the agent hosts calls itself, on its own computer, like a person. The computer could already do everything but sound
- [x] `voice` tool: a live spoken conversation in Chrome. Whole test call on a real computer: answers after 1.6 to 2.1 s (4.1 s with a search), stops when interrupted, searched the web, said it is an AI when asked, hung up after goodbye
- [x] Safety: once people talk to the agent, its browser, computer and the owner's apps and files are off in code until the call ends (`voice.test.ts`, `evals/voice.eval.ts`). The eval first showed a caller getting the owner's Gmail opened
- [ ] A real Google Meet hosted by the agent: needs the owner to sign in to Google on the agent's screen
- [x] Work side: the owner's agent does jobs with its normal tools during the meeting, each step after the owner's OK (section 4)
- [x] Recall.ai removed: code, package, variables, docs, privacy page

## 7. File library, graph and Modal (2026-12-30, `docs/docs/features/library-rag.md`)
- [x] Deployed to Modal and read 8 hard files (39 pages: scan, photo, Word, Excel, PowerPoint, chart, invoices, a 29-page paper): no gaps, every checked number right, 8 of 8 questions found the right file first, 282 s in all
- [x] Found and fixed: the main reader refused every page, dots could not be clicked in Brave, a busy facts model left a file without a graph
- [ ] **Needs you:** Modal > Usage & Billing: usage limit above the free credits, and a spend limit above $0. Until then the four "(Modal)" chat models and the graph's facts model answer 429
- [ ] After that: one real chat with each Modal model, and the first graph from real files (so far only seen with made-up data)
- [ ] A real chat that answers from uploaded files with source chips, `related` facts and `explore_graph` (tools are tested, not through a chat)
- [ ] Upload through Settings > Upload files in the browser against the live Modal service (the live test used the same backend code, not the page)
- [ ] The owner decides: the price of a page. 1 credit (`PAGE_CREDITS`) loses money on small uploads; estimate $0.004 a page for 39 pages, under $0.001 in bulk; 3 credits suggested. Check it against Modal's bill first
- [ ] The first search after a quiet time took 37 s (later ones about 4 s): wait for real use, then decide on a GPU that stays on (about $530 a month)
- [ ] The same person written two ways ("Maria Lopez", "M. Lopez") is two dots
- [ ] Handwriting was never tested

## 8. The user's own keys (2026-12-30, `docs/docs/features/model-providers-byok.md`)
- [x] Chat on an own key needs no plan and no credits: real reply on the owner's DeepSeek key, credits unchanged
- [x] At 0 credits web search, app actions, connectors and file search stop (`stopped.test.ts`); media on an own key costs nothing and has no daily limit
- [ ] Not tried for real, it costs the owner's OpenRouter money: an image, a video, speech, music, a transcript, voice typing and a call on an own OpenRouter key
- [ ] Not tried for real: a chat on an own key with exactly 0 credits

## 9. Before this goes live
- [ ] **Needs you:** new Modal token (the first one was pasted into a chat) and a new password for the dev database
- [ ] **Needs you:** on Railway, agent and backend: `RAG_URL`, `MODAL_KEY`, `MODAL_SECRET`, `MODAL_LLM_URL`
- [ ] Merging to `main` runs migration `0046_library` on the production database (it turns on pgvector)
- [ ] The price list has 84 models after the sync; the newly added ones were not each called once
