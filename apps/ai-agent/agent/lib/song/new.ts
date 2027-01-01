import { type Ask, audio, MB, type Rule } from "./rule";

// New music: from words, from a melody, from a song it should sound like, or from a picture or video.
const version = ({ mureka }: Ask) => mureka.id.replace("fal/mureka-", "v");
// Only V9.6 takes a wanted length.
const length = (ask: Ask) =>
	version(ask) === "v9.6" ? { duration: ask.input.length } : {};

export function song(ask: Ask): Rule {
	const { fileId, use, lyrics, prompt, gender } = ask.input;
	const base = {
		run: `mureka/${version(ask)}/generate/song`,
		usd: ask.mureka.song,
	};
	// Mureka takes a melody or a style, never both.
	if (fileId && use === "melody")
		return {
			...base,
			needs: ["lyrics"],
			body: { lyrics, gender, ...length(ask) },
			file: audio("melody_id", "melody"),
		};
	return {
		...base,
		// Without lyrics Mureka writes them itself, for three to seven times the price.
		needs: ["lyrics", "prompt"],
		body: { lyrics, prompt, gender, ...length(ask) },
		file: fileId ? audio("reference_id", "reference") : undefined,
	};
}

export function instrumental(ask: Ask): Rule {
	const { fileId, prompt } = ask.input;
	const base = {
		run: `mureka/${version(ask)}/generate/instrumental`,
		usd: ask.mureka.song,
	};
	// A piece to go by, or words: never both.
	return fileId
		? {
				...base,
				needs: [],
				body: {},
				file: audio("instrumental_id", "instrumental"),
			}
		: { ...base, needs: ["prompt"], body: { prompt, ...length(ask) } };
}

export function soundtrack({ input, type }: Ask): Rule {
	const video = type.startsWith("video/");
	return {
		needs: ["fileId"],
		run: "mureka/v9.5/generate/soundtrack",
		usd: 0.1,
		body: { prompt: input.prompt },
		file: {
			field: video ? "video_id" : "image_id",
			purpose: "soundtrack",
			types: /^(video|image)\//,
			max: (video ? 100 : 50) * MB,
		},
	};
}
