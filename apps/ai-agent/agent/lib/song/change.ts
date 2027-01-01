import { type Ask, audio, ms, type Rule } from "./rule";

// A song the user already has, changed: longer, in another style, one part sung anew, or with a track more.
export const extend = ({ input }: Ask): Rule => ({
	needs: ["fileId", "lyrics", "start"],
	run: "mureka/v8/song/extend",
	usd: 0.1,
	body: {
		lyrics: input.lyrics,
		extend_at: ms(input.start),
		extend_type: input.before ? "head" : "tail",
	},
	file: audio("upload_audio_id", "audio"),
	maxLyrics: 3000,
});

export const remix = ({ input, mureka }: Ask): Rule => ({
	needs: ["fileId", "lyrics", "prompt"],
	run: mureka.remix.run,
	usd: mureka.remix.price,
	body: { lyrics: input.lyrics, prompt: input.prompt },
	file: audio("upload_audio_id", "remix"),
});

export const edit = ({ input }: Ask): Rule => ({
	needs: ["fileId", "lyrics", "start", "end"],
	run: "mureka/api/song/edit",
	usd: 0.1,
	body: {
		lyrics: input.lyrics,
		edit_start: ms(input.start),
		edit_end: ms(input.end),
	},
	file: audio("upload_audio_id", "audio"),
	maxLyrics: 3000,
});

export const add_track = ({ input }: Ask): Rule => ({
	needs: ["fileId", "track", "prompt"],
	run: "mureka/v8/generate/track",
	usd: 0.09,
	body: {
		generate_type: input.track,
		prompt: input.prompt,
		lyrics: input.lyrics,
		generate_start: ms(input.start),
		// An end is only taken together with a start.
		generate_end: input.start === undefined ? undefined : ms(input.end),
		vocal_gender: input.track === "Vocals" ? input.gender : undefined,
	},
	file: audio("upload_audio_id", "audio"),
});
