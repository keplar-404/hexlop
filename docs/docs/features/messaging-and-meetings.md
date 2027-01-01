# Telegram, Slack and meetings

Status (2026-12-28): Telegram works with a real bot (list of what was tried: `TODO.md`, section 1). Slack works in a real workspace (`TODO.md`, section 3). Meetings also worked in one short real Google Meet with one person (still untested: `TODO.md`, section 4).

## Telegram

A person links their Telegram in Settings > Messaging (a one-time link, 10 minutes). After that the bot talks to their own agents, in the same conversations the website shows.

- A message goes to the picked agent (Admin first). `Name: message` (or `Name, message`, as voice notes write it) reaches another one. `/agents`, `/mode`, `/model`, `/stop`, `/usage`, `/help`, `/disconnect`. `/model` opens a menu for the chat model, its thinking level, and the image, video and vision models, the user's own keys included (`lib/messenger/model-menu.ts`, `model-choices.ts`; saved in `messenger_link.picks`, migration 0045). They are Telegram's own picks: the website keeps its picks per browser.
- Approvals and questions come with buttons. A press counts once, and only from the linked person.
- An approval or question asked in a **website chat** also goes to every linked messenger at once (Telegram and Slack), with the agent's name (2026-12-31). Answer it in any place; the old buttons elsewhere then say it was already handled. The task goes on in the website's mode, and its replies stay on the website. One asked in Telegram, Slack or a Slack channel goes nowhere else (`marked` in `lib/messenger/push.ts`).
- Photos and files go in; files, images, videos and the visual replay page come out. Voice notes are turned into text.
- Routine results and routine drafts are pushed to the phone.
- A sign-in or captcha on the computer: the `browser` tool says so in its page text, so the agent asks with the buttons Done and Skip it. The user opens the chat on the website, presses Take control, then Done; the agent looks at the page again. On an https site the question also has an Open the chat button.
- Limits: 30 messages a minute per Telegram account, then one warning and silence until the minute is over. An account that isn't linked gets the connect hint 3 times an hour and never reaches a model. Both are counted in memory, per server copy.
- Private chats only; group messages are ignored.

Code: `apps/ai-agent/agent/channels/telegram.ts`, `hooks/messengers.ts`, `lib/telegram/`, `lib/messenger/`; linking in `apps/backend/src/messengers.ts` and `packages/shared/src/messengers.ts`; `components/settings/messaging.tsx`.

## Slack

- One button, "Connect", in the Slack row: the person signs in with Slack, so the bot knows whose agents to use. If the bot isn't in that workspace yet, Slack then asks them to add it (`slack-return.ts`).
- **Private messages** work as in Telegram: the same conversation as on the website, answers in the chat itself, `Name: message`, buttons for approvals, questions and routine drafts, files both ways, voice clips turned into text, routine results. The same limits (30 messages a minute, the connect hint) apply.
- **`/hexlop`** opens the menu; `/hexlop agents`, `mode`, `model`, `stop`, `usage`, `help` and `disconnect` go straight there. One command, because Slack's commands are shared by every app of a workspace. Used in a channel, it answers in the private messages.
- **In a channel**, mention the bot. It answers in the thread, with the agent, mode and models picked with `/hexlop`. The conversation is the thread's own, not the website's. A thread belongs to whoever started it. Others who mention it there are refused, because a session holds one person's data.
- The approval card of a channel goes to the asker's direct messages. Nobody else's press counts.
- Files sent to it are kept in the agent's chat like website uploads (`lib/keep-upload.ts`, shared with Telegram; up to 20 MB); the agent opens them with `view_file`. eve's own file handling is off: it puts them where our agents can't reach. In a channel, a voice clip arrives as a file, not as text.
- Removing the app from the workspace deletes its token. Tokens are stored encrypted.

How it fits together: every Slack request comes to `/slack/webhook` (`channels/slack-inbox.ts`), which checks Slack's signature. Private messages, `/hexlop` and our own buttons are answered there; the rest is passed on unchanged to eve's Slack channel (`channels/slack.ts`), because eve's hooks can't write to the website's conversation.

Code: `channels/slack-inbox.ts`, `channels/slack.ts`, `lib/slack/`, `apps/backend/src/slack-oauth.ts`, `packages/shared/src/slack.ts`. Shared with Telegram: `lib/messenger/` (menus, buttons, limits, voice, sending) and `hooks/messengers.ts`; each messenger only has its own `outlet.ts` (how to send) and parsing.

## Meetings (Zoom, Google Meet, Teams)

Ask any agent, on the website, in Telegram or in Slack: "join this meeting <link>", now or up to 7 days ahead. [MeetStream](https://meetstream.ai) puts the bot in the meeting and only carries sound and chat. The talk itself is our own live voice (`lib/voice/talk.ts`, the same as for calls below), running on our server beside the agent's chat, which stays free for other work.

- **Notes only** (the default) or **talking** (`speak`): when the user is there themselves it only listens. It then runs without any voice code (`lib/meeting/listen.ts`), so nothing said there can make it speak, and says so in the meeting chat.
- **Calendar:** connect a calendar app and ask for a daily routine that joins every meeting with a link. It uses the normal routines and `meeting` (`list`, `join` with `at`, `leave` for cancelled ones); a meeting added later the same day waits for the next run. Tested with a real Google Calendar (2026-12-28): it books, moves the booking when the event moves, and leaves other bookings alone. A booking that is called off sends no notes.
- Talking, it says that it is an AI and takes notes, listens, answers aloud (questions from the meeting chat too), and stops when someone speaks over it. Among several people it answers only when spoken to: a small model decides from the last words (`for-me.ts`, 20 of 20 sample situations, about 0.8 s more, after the words are written down), and a name rule takes over if that model fails. Measure again with `scripts/for-me.ts`.
- With one person it answers about 2 s after they stop (measured on a real recording, 2026-12-28); in a group 3 to 4 s, because it first finds out who was spoken to.
- A web search runs while it talks. Other work asked for in the call is handed over: a turn of its own in the owner's chat, and the result is told in the call with `meeting` `say`. The owner can use `say` and `leave` too.
- It leaves when told goodbye, when everyone is gone, or when its time is up. Notes, the transcript and a recording link then come to the owner's chat and to every messenger they connected. So do the approvals of a handed-over job: answer in one place, and the button in the other says it was already handled. If a handed-over job still waits for the owner's OK, the notes come after that is answered; words it only wanted to say in the meeting are declined by themselves when the meeting ends (`lib/meeting/say.ts`). So does whatever the owner types in that chat.

**Who can do what.** The voice in the call has no apps, files, memory or other chats: only the owner's `brief`, which anyone in the meeting can get out of it, and web search. Handed-over work runs in Ask mode even if the chat is in Full mode, so the owner approves each step that touches something. The notes are written in Plan mode, because the transcript is other people's words: it can read, not act.

A routine run can only listen there: nobody watches it, and an invitation is a stranger's text.

**Price.** The bot's time, waiting room included ($0.35 an hour at MeetStream, × 2, so 700 credits), plus the live voice when it talks (notes only costs nothing more). The credits for the longest stay are held at joining and the real time is charged once at the end. A bot that failed to join is free. A daily sweep closes meetings whose end was never reported.

**Limits.** 10 meetings booked or running at a time, 4 hours each. The host may have to let the bot in (it waits 10 minutes). On Zoom the host must have started the meeting and also press "Allow Recording", or the bot hears nothing. It can't mute, admit or remove people. The website shows no live video of the meeting. Notes are kept 30 days (or until the agent is deleted), the recording 7 days at MeetStream; its link in the notes works for an hour, ask the agent for a new one. After a restart of our server or a dropped line the bot connects again and the talk goes on from what was written down.

Code: `tools/meeting.ts`, `meeting_notes.ts`, `lib/meeting/`, `channels/meetings.ts`, `packages/shared/src/meetings.ts`.

## Call your agent (website)

The phone button at the top of an agent's chat opens a call window: face, status and time, a live wave of whoever speaks, mute, transcript, hang up. Closing the window makes it a small bar, so the chat can be used meanwhile; opening another chat doesn't end the call. Groups have no button.

- The browser sends its microphone to `/eve/v1/call` on the agent's server (`channels/calls.ts`, a WebSocket) and plays what comes back. The talk is the same live voice as in meetings (`lib/voice/talk.ts`), with its own rules for talking to the owner (`ownerRules` in `prompt.ts`). It knows the agent's instructions, the memory and the last 8 messages of the chat, each cut short because every answer pays for them (`lib/call/brief.ts`).
- Work ("make a file", "read my mail") goes to the agent's chat as a turn of its own, with the user's own mode and model, and the result is told in the call (`lib/call/to-chat.ts`). When it needs an OK, the voice says to answer the card in the chat; that result then only shows in the chat. Only the user's own words start work, never a note about a job: told that one had failed, it started it again three times.
- After the call the transcript goes into the chat as a card, and the agent sums it up in Plan mode. Nothing is sent when the user said nothing. The sound is not stored.
- Signing out or leaving the app hangs up. During a call the open chat looks for a new session, so work in a chat without messages shows there at once (`components/chat/use-call-session.ts`).
- **Who gets in:** the first message carries the sign-in token (not the address, which ends up in logs) and the agent must be the user's own. 10 calls a minute, one at a time per user, an hour at most; a minute of silence ends it unless work is running.
- **Speed and price** (2026-12-28, five test calls with a computer voice): the answer starts about 1.6 s after the last word: a 0.6 s pause that shows you are done, then 0.8 to 1.3 s for the model (six tries). About 3 credits an answer, 10 a web search: roughly 35 credits a minute of steady talk.
- **Real-time voice (optional, not yet proven in a whole call):** with `OPENROUTER_REALTIME_KEY` set, a call first tries `google/gemini-live-1` on OpenRouter's realtime API (alpha), which listens and speaks on one open line (`lib/voice/live-talk.ts`, `live-socket.ts`, paid in `live-bill.ts`). Same recordings, model alone: the answer starts after 1.1 to 1.2 s (1.4 to 1.7 s when it hands over work), about $0.03 a minute. If the line can't open, breaks, reports an error or stops answering for 15 s (OpenRouter ends one after 30 minutes), the call goes on with the voice above. The key's workspace must have no guardrails (else 403) and must forbid training on data, because `NO_TRAINING` can't be sent there. Each open call needs about $1 of balance, else 402.

Code: `apps/web/src/features/call/`, `public/call-mic.js`, `components/chat/call-card.tsx`; `apps/ai-agent/agent/channels/calls.ts`, `lib/call/`.

## Calls from the agent's own computer (`voice`)

The agent opens a call in Chrome on its cloud computer, as a person would, and `voice` gives it ears and a voice there. No meeting service is used.

- `start` makes a virtual speaker and microphone (PulseAudio, already in the computer image) for that agent only, and lets Chrome use the microphone. Chrome only looks for sound once, so its sound process is restarted if a page was open first. Google Meet turned the agent away as a guest (2026-12-26, "You can't join this video call"); signing in to Google on its screen should avoid that, not tested yet. Every agent has its own Linux user, screen, browser and sound, so several can be on calls at once.
- `talk` is a live conversation. Sound streams both ways between Chrome and our server (`line.ts`); after a 0.6 s pause (1.2 s after only a word or two, when people are often still thinking) the sound goes to `google/gemini-3.1-flash-lite`, which hears it and writes the answer (`speak-model.ts`), and `google/gemini-3.8-flash-lite-tts` says each sentence as soon as it is written (`aloud.ts`; both paid in `reply.ts`). That is the voice of group meetings, where the agent first decides whether it was spoken to, and the backup of every call. With one person on the line (website, computer, or a meeting of two) Gemini Live 1 holds the call on one open line (`live-talk.ts`, needs `OPENROUTER_REALTIME_KEY`); `best-talk.ts` picks the voice, changes it when others join or the line breaks, and opens a line again that ended after its 30 minutes. The live voice begins with a tiny reaction that fits what was said ("Ugh, that's so frustrating.") and names what it looks up. In a group a small model writes that reaction beside the decision whether the agent was spoken to (`lib/meeting/reaction.ts`, `for-me.ts`); it is said while the answer is prepared, and it also says when the web must be searched, which is then forced, so the agent can't guess. When an answer takes longer than 4.5 s, or it looks something up or passes work on, a short filler in the same voice covers the wait ("One moment please, I'm checking that now."; `fillers.ts`). Fillers are made once per server start, on us, and only used while the call is in English; in other languages the model says it itself. When somebody speaks over the agent, it stops.
- During the talk the model can search the web, hand work to the agent (`task`: the agent does it and calls `talk` again), or hang up. Words are turned into text beside the talk, for the notes; the sound itself is not stored.
- `stop` ends the call and forgets it.
- To host its own Google Meet, the owner first signs in to Google on the agent's screen (Take control). The agent never sees the password.

**Safety.** The agent keeps the owner's login here, unlike in a meeting it was sent to, so the approval gate closes tools (`lib/voice/call.ts`), also for helpers. From `start`, connected apps, files, routines and other agents are off. From the first `talk`, the browser, apps and shell are off too, because that browser is signed in to the owner's sites; web search, time and calculate stay. `stop` opens everything again, and so do 10 minutes without a `talk`. After `stop` the callers' words are still in the chat: the instructions tell the agent to do only what the owner's goal covers, and risky app actions wait for the owner. Use Full mode: in Ask mode every browser step needs approval.

**Honesty.** The agent says in its greeting that it is an AI and takes notes, and says so again when asked. This is not a setting.

**Speed.** Measured 2027-01-01 with recorded callers, not in a real call. Live line: the answer starts 1.0 to 1.3 s after the last word, for about $0.03 a minute. A group meeting: 3.1 to 4.3 s after the last word (3.9 to 5.7 s before the reactions); writing down the words takes 0.8 to 1.8 s of it. The other voice with one person: the first sound comes 2.1 to 2.6 s after the sound is sent, to which the pause adds 0.6 s. It answers Bengali in Bengali. With the voice before, on a real computer (2026-12-26, two test calls), from the end of the caller's sentence to the agent's voice: 1.6 to 2.1 s, and 4.1 s when it started a web search first. It stops about 0.7 s after someone cuts in. **Price:** a 50 s test call with one search was 29 credits.

Code: `tools/voice.ts`, `lib/voice/` (`talk.ts` runs the conversation, `ears.ts` finds who speaks when, `prompt.ts` holds its rules, `sound.ts` runs on the computer, `call.ts` is the safety gate).

## Set up

Put the variables in `.env` and on Railway (names in [`.env.example`](../../../.env.example)). Without them a feature is off and the rest works.

1. **Telegram:** make a bot with @BotFather. Set the token, its username and a random webhook secret. Then, in `apps/ai-agent`, with those variables loaded: `bun scripts/telegram.ts https://<site>` once for production, or `bun scripts/telegram.ts` while developing (no public address needed).
2. **Slack:** make an app at api.slack.com/apps.
   - Bot scopes: `app_mentions:read`, `chat:write`, `commands`, `files:read`, `files:write`, `im:history`, `im:write`. User sign-in: `openid`, `profile`.
   - Events: `app_mention`, `message.im`, `app_uninstalled`.
   - Slash command: `/hexlop`. Address for it, for Events and for Interactivity: `https://<site>/slack/webhook`. Redirect address: `https://<site>/dh/settings/messaging`.
   - Turn on public distribution so other workspaces can add it.
   - Keep Socket Mode off: Slack may switch it on for a new app, and then sends nothing to the address.
   - In dev, Slack's sign-in refuses `http://localhost` ("invalid redirect_uri", seen 2026-12-28): set `WEB_URL` to an https tunnel and restart.
3. **Meetings:** make an account at app.meetstream.ai and set `MEETSTREAM_API_KEY`. Nothing to set in its dashboard. It needs a public address to send the sound to: in dev, start a tunnel to port 3000 and set `MEETING_BASE_URL` to its address. Zoom works best with your own Zoom Marketplace app.
