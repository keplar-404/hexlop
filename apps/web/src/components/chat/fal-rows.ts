import { creditsLabel, mediaCredits } from "@repo/shared/credit-rates";
import { falModels } from "@repo/shared/fal-models";
import { mediaModels } from "@repo/shared/models";
import { fitVideo } from "@repo/shared/video-fit";
import type { Row } from "./picker-row";

const row = (
	m: { id: string; name: string; maker: string },
	note: string,
	caps: Row["caps"] = [],
): Row => ({
	id: m.id,
	name: m.name,
	note,
	group: m.maker,
	logo: m.maker,
	caps,
});

// The models we run on fal.ai, and every music model (Lyria runs on OpenRouter).
export const falImageRows = falModels.image.map((m) =>
	row(m, `${mediaCredits(m.price)} credits an image`, m.edit ? ["edits"] : []),
);
export const falVideoRows = falModels.video.map((m) => row(m, videoNote(m)));
const murekaRows = falModels.music.map((m) =>
	row(
		m,
		`Full songs, and everything after: extend, remix, edit, split · ${creditsLabel(mediaCredits(m.song), "a song")}`,
	),
);
const lyriaRows = mediaModels.music.map((m, i) =>
	row(
		{ ...m, maker: "google" },
		// The first is the default: with it the agent picks a clip or a full song (media-audio.ts).
		`${i ? "Full song" : "30 second clip, or a full song when you ask"} · ${creditsLabel(mediaCredits(m.price), i ? "a song" : "a clip")}`,
	),
);
export const musicRows = (fal: boolean) =>
	fal ? [...lyriaRows, ...murekaRows] : lyriaRows;

type Res = "480p" | "720p" | "1080p";
// The smallest and the biggest size the model really makes, each with its price.
export function videoNote(m: { id: string; price: Record<Res, number> }) {
	const made = (resolution: Res) =>
		fitVideo(m.id, { seconds: 5, resolution, aspectRatio: "16:9" }).resolution;
	const [low, high] = [made("480p"), made("1080p")];
	const first = `${mediaCredits(m.price[low])} credits a second at ${low}`;
	return low === high
		? first
		: `${first}, ${mediaCredits(m.price[high])} at ${high}`;
}
