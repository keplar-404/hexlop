import { type Ask, audio, MB, ms, type Rule } from "./rule";

const SPLIT = {
	"2": { model: "audio-separation-3", usd: 0.2 },
	"5": { model: "audio-separation-1", usd: 0.06 },
	"12": { model: "audio-separation-2", usd: 0.7 },
};

// What is in a song: its parts, words, style and notes, or its words as a video.
export function split({ input }: Ask): Rule {
	const { model, usd } = SPLIT[input.parts ?? "2"];
	return {
		needs: ["fileId"],
		run: "mureka/api/song/stem",
		usd,
		body: { model },
		file: audio("audio_url"),
	};
}

export const read_lyrics = (): Rule => ({
	needs: ["fileId"],
	run: "mureka/api/song/recognize",
	usd: 0.01,
	body: {},
	file: audio("upload_audio_id", "audio"),
});

export const describe = (): Rule => ({
	needs: ["fileId"],
	run: "mureka/api/song/describe",
	usd: 0.1,
	body: {},
	file: audio("audio_url"),
});

export const sheet_music = ({ input }: Ask): Rule => ({
	needs: ["fileId"],
	run: "mureka/api/song/transcribe",
	usd: 0.2,
	body: { title: input.title },
	file: audio("audio_url", undefined, 100 * MB),
});

export const lyrics_video = ({ input }: Ask): Rule => ({
	needs: ["fileId", "start", "end"],
	run: "mureka/api/generate/lyrics-video",
	usd: 0.1,
	body: {
		title: input.title,
		aspect_ratio: input.shape,
		selection_start: ms(input.start),
		selection_end: ms(input.end),
	},
	file: audio("upload_audio_id", "audio"),
});
