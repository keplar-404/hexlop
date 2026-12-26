# Telegram, Slack and meetings

Status (2026-12-26): built and tested against stand-ins for Telegram, Slack and MeetStream. Meetings also worked in one short real Google Meet with one person (what is still untested: `TODO.md`, section 4). Not tried yet with a real bot or a real Slack workspace: those need the owner's accounts (see "Set up").

## Telegram

A person links their Telegram in Settings > Messaging (a one-time link, 10 minutes). After that the bot talks to their own agents, in the same conversations the website shows.

- A message goes to the picked agent (Admin first). `Name: message` reaches another one. `/agents`, `/mode`, `/model`, `/stop`, `/usage`, `/help`, `/disconnect`.
- Approvals and questions come with buttons. A press counts once, and only from the linked person.
- Photos and files go in; files, images, videos and the visual replay page come out. Voice notes are turned into text.
- Routine results and routine drafts are pushed to the phone.
- Private chats only; group messages are ignored.

Code: `apps/ai-agent/agent/channels/telegram.ts`, `hooks/telegram.ts`, `lib/telegram/`; linking in `apps/backend/src/messengers.ts` and `packages/shared/src/messengers.ts`; `components/settings/messaging.tsx`.

## Slack

- "Add to Slack" puts the bot in a workspace. Every other person signs in with Slack once, so the bot knows whose agents to use.
- Mention the bot in a channel, or write to it directly. It answers in the thread.
- A thread belongs to whoever started it. Others who mention it there are refused, because a session holds one person's data.
- In a channel, the approval card goes to the asker's direct messages. Nobody else's press counts.
- Removing the app from the workspace deletes its token. Tokens are stored encrypted.

Code: `channels/slack.ts`, `lib/slack/turn.ts`, `apps/backend/src/slack-oauth.ts`, `packages/shared/src/slack.ts`.

## Meetings (Zoom, Google Meet, Teams)

Ask any agent, on the website or in Telegram: "join this meeting <link>", now or up to 7 days ahead. [MeetStream](https://meetstream.ai) puts the bot in the meeting and only carries sound and chat. The talk itself is our own live voice (`lib/voice/talk.ts`, the same as for calls below), running on our server beside the agent's chat, which stays free for other work.

- **Notes only** (the default) or **talking** (`speak`): when the user is there themselves it only listens. It then runs without any voice code (`lib/meeting/listen.ts`), so nothing said there can make it speak, and says so in the meeting chat.
- **Calendar:** connect a calendar app and ask for a daily routine that joins every meeting with a link. It uses the normal routines and `meeting` (`list`, `join` with `at`, `leave` for cancelled ones); a meeting added later the same day waits for the next run. Tested: the booking, listing and calling off. Not tested: a whole routine with a real calendar.
- Talking, it says that it is an AI and takes notes, listens, answers aloud (questions from the meeting chat too), and stops when someone speaks over it. Among several people it answers only when spoken to: a small model decides from the last words (`for-me.ts`, 20 of 20 sample situations, about 0.8 s more), and a name rule takes over if that model fails. Measure again with `scripts/for-me.ts`.
- A web search runs while it talks. Other work asked for in the call is handed over: a turn of its own in the owner's chat, and the result is told in the call with `meeting` `say`. The owner can use `say` and `leave` too.
- It leaves when told goodbye, when everyone is gone, or when its time is up. Notes, the transcript and a recording link then come to the owner's chat and Telegram. If a handed-over job still waits for the owner's OK, the notes come after that is answered. So does whatever the owner types in that chat.

**Who can do what.** The voice in the call has no apps, files, memory or other chats: only the owner's `brief`, which anyone in the meeting can get out of it, and web search. Handed-over work runs in Ask mode even if the chat is in Full mode, so the owner approves each step that touches something. The notes are written in Plan mode, because the transcript is other people's words: it can read, not act.

A routine run can only listen there: nobody watches it, and an invitation is a stranger's text.

**Price.** The bot's time, waiting room included ($0.35 an hour at MeetStream, × 2, so 700 credits), plus the live voice when it talks (notes only costs nothing more). The credits for the longest stay are held at joining and the real time is charged once at the end. A bot that failed to join is free. A daily sweep closes meetings whose end was never reported.

**Limits.** 10 meetings booked or running at a time, 4 hours each. The host may have to let the bot in (it waits 10 minutes). It can't mute, admit or remove people. The website shows no live video of the meeting. Notes are kept 30 days (or until the agent is deleted), the recording 7 days at MeetStream. A restart of our server ends a running talk.

Code: `tools/meeting.ts`, `meeting_notes.ts`, `lib/meeting/`, `channels/meetings.ts`, `packages/shared/src/meetings.ts`.

## Calls from the agent's own computer (`voice`)

The agent opens a call in Chrome on its cloud computer, as a person would, and `voice` gives it ears and a voice there. No meeting service is used.

- `start` makes a virtual speaker and microphone (PulseAudio, already in the computer image) for that agent only, and lets Chrome use the microphone. Chrome only looks for sound once, so its sound process is restarted if a page was open first. Google Meet turned the agent away as a guest (2026-12-26, "You can't join this video call"); signing in to Google on its screen should avoid that, not tested yet. Every agent has its own Linux user, screen, browser and sound, so several can be on calls at once.
- `talk` is a live conversation. Sound streams both ways between Chrome and our server (`line.ts`); after a 0.6 s pause the words go to one audio model (`openai/gpt-audio-mini`, on our OpenRouter key) that hears, thinks and speaks (`reply.ts`). When somebody speaks over the agent, it stops.
- During the talk the model can search the web, hand work to the agent (`task`: the agent does it and calls `talk` again), or hang up. Words are turned into text beside the talk, for the notes; the sound itself is not stored.
- `stop` ends the call and forgets it.
- To host its own Google Meet, the owner first signs in to Google on the agent's screen (Take control). The agent never sees the password.

**Safety.** The agent keeps the owner's login here, unlike in a meeting it was sent to, so the approval gate closes tools (`lib/voice/call.ts`), also for helpers. From `start`, connected apps, files, routines and other agents are off. From the first `talk`, the browser, apps and shell are off too, because that browser is signed in to the owner's sites; web search, time and calculate stay. `stop` opens everything again, and so do 10 minutes without a `talk`. After `stop` the callers' words are still in the chat: the instructions tell the agent to do only what the owner's goal covers, and risky app actions wait for the owner. Use Full mode: in Ask mode every browser step needs approval.

**Honesty.** The agent says in its greeting that it is an AI and takes notes, and says so again when asked. This is not a setting.

**Speed.** On a real computer (2026-12-26, two test calls), from the end of the caller's sentence to the agent's voice: 1.6 to 2.1 s, and 4.1 s when it started a web search first. It stops about 0.7 s after someone cuts in. **Price:** a 50 s test call with one search was 29 credits.

Code: `tools/voice.ts`, `lib/voice/` (`talk.ts` runs the conversation, `ears.ts` finds who speaks when, `prompt.ts` holds its rules, `sound.ts` runs on the computer, `call.ts` is the safety gate).

## Set up

Put the variables in `.env` and on Railway (names in [`.env.example`](../../../.env.example)). Without them a feature is off and the rest works.

1. **Telegram:** make a bot with @BotFather. Set the token, its username and a random webhook secret. Then, in `apps/ai-agent`, with those variables loaded: `bun scripts/telegram.ts https://<site>` once for production, or `bun scripts/telegram.ts` while developing (no public address needed).
2. **Slack:** make an app at api.slack.com/apps.
   - Bot scopes: `app_mentions:read`, `chat:write`, `files:read`, `files:write`, `im:history`, `im:write`. User sign-in: `openid`, `profile`.
   - Events: `app_mention`, `message.im`, `app_uninstalled`.
   - Events and Interactivity address: `https://<site>/eve/v1/slack`. Redirect address: `https://<site>/dh/settings/messaging`.
   - Turn on public distribution so other workspaces can add it.
3. **Meetings:** make an account at app.meetstream.ai and set `MEETSTREAM_API_KEY`. Nothing to set in its dashboard. It needs a public address to send the sound to: in dev, start a tunnel to port 3000 and set `MEETING_BASE_URL` to its address. Zoom works best with your own Zoom Marketplace app.
