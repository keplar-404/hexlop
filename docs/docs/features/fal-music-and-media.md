# fal.ai: Mureka songs and more creative models

Added 2027-01-01, beside the OpenRouter models (all of them stay, Lyria too). **Not tried with a real key yet**: the request shapes and prices come from fal.ai's pages of that day.

## Switch it on

Put `FAL_KEY` in `.env` (Railway: the backend and agent services). Without it the models are not in the pickers and the agent has no `song` tool.

## Models (`packages/shared/src/fal-models.ts`)

| Kind | Model | fal.ai price | Credits |
| --- | --- | --- | --- |
| Music | Mureka V9 | $0.045 a song | 90 |
| Music | Mureka V9.6 | $0.15 a song | 300 |
| Image | Ideogram 4.6 (new images only) | $0.06 | 120 |
| Image | Qwen Image 3.5 | $0.012, an edit up to $0.032 | 24, 64 |
| Video | Kling 4.0 | $0.157 a second at 720p, $0.235 at 1080p | 314, 470 |
| Video | Kling 4.0 Flash (720p) | $0.094 a second | 188 |
| Video | PixVerse V7 | $0.036 to $0.142 a second | 72 to 285 |

Only models OpenRouter doesn't have. Ids start with `fal/`, so none is ever sent to OpenRouter. Ideogram has no edit here: its price depends on the size of the user's picture.

## The music picker

The prompt bar's fifth picker (`hexlop.music`), and "Music" in the Telegram and Slack model menus. Lyria picked: `media` (kind `music`). Mureka picked: `media` sends the agent to `song`. Lyria 3 Clip is the default, and with the default the agent chooses between a clip and a full song.

## The `song` tool (`agent/tools/song.ts`, `agent/lib/song/`)

One workflow tool, one rule per action (`new.ts`, `change.ts`, `read.ts`). Handing over a file adds $0.01.

| Action | fal.ai price |
| --- | --- |
| `song`, `instrumental` | the picked version's |
| `soundtrack` (for a picture or video), `extend`, `edit`, `describe`, `lyrics_video` | $0.10 |
| `remix` | $0.20 (V9), $0.50 (V9.6) |
| `add_track` | $0.09 |
| `split` | 2 parts $0.20, 5 parts $0.06, 12 parts with MIDI $0.70 |
| `read_lyrics` | $0.01 |
| `sheet_music` | $0.20 |

- The agent writes the lyrics: without them Mureka asks $0.30 to $0.50.
- It works on a file id, never on Mureka's own song id: the file id proves the song is this user's. Songs to work on: up to 10 MB.
- Flow: check the request, daily limit (30), reserve credits, hand over the file, start, look every 15 s for up to 20 minutes, save, pay. Nothing made, nothing paid.
- Always our key, so always credits, also for users with their own OpenRouter key.
- Left out: voice cloning ($3.50 each, and it needs a proof of whose voice it is), podcasts, and lyrics by Mureka (the agent writes them).

Tests: `packages/shared/src/fal-models.test.ts`, `apps/ai-agent/test/song.test.ts`, `apps/ai-agent/test/fal-credits.test.ts` (needs `TEST_DATABASE_URL`).
