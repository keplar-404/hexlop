import { z } from "zod";

// What the agent can ask Mureka for. No server imports: the workflow body reads this too.
export const SONG_ACTIONS = {
	song: "Make a song",
	instrumental: "Make an instrumental",
	soundtrack: "Make a soundtrack",
	extend: "Extend a song",
	remix: "Remix a song",
	edit: "Edit part of a song",
	add_track: "Add a track",
	split: "Split a song into parts",
	read_lyrics: "Read a song's lyrics",
	describe: "Describe a song",
	sheet_music: "Write sheet music",
	lyrics_video: "Make a lyrics video",
} as const;
export type SongAction = keyof typeof SONG_ACTIONS;

const seconds = z.number().min(0).max(600).optional();

export const songInput = z.object({
	action: z.enum(Object.keys(SONG_ACTIONS) as [SongAction, ...SongAction[]]),
	fileId: z
		.string()
		.max(1024)
		.optional()
		.describe("The song (or for soundtrack the picture or video) to work on"),
	use: z
		.enum(["style", "melody"])
		.optional()
		.describe(
			"song with a fileId: copy its style (default) or sing its melody",
		),
	prompt: z
		.string()
		.max(1024)
		.optional()
		.describe("Genre, mood, instruments, tempo, voice"),
	lyrics: z
		.string()
		.max(5000)
		.optional()
		.describe("With [Verse], [Chorus], [Bridge] labels"),
	gender: z.enum(["female", "male"]).optional().describe("Who sings"),
	length: z
		.number()
		.int()
		.min(120)
		.max(300)
		.optional()
		.describe("Seconds wanted; Mureka V9.6 only"),
	start: seconds.describe(
		"Seconds. edit, add_track, lyrics_video: where the part starts. extend: where the new part joins",
	),
	end: seconds.describe(
		"Seconds. edit, add_track, lyrics_video: where it ends",
	),
	before: z
		.boolean()
		.optional()
		.describe("extend: put the new part before the song, not after"),
	track: z
		.enum([
			"Vocals",
			"Instrumental",
			"Drums",
			"Bass",
			"Guitar",
			"Keyboard",
			"Percussion",
			"Strings",
			"Synth",
			"FX",
			"Brass",
			"Woodwinds",
		])
		.optional()
		.describe("add_track: what to add"),
	parts: z
		.enum(["2", "5", "12"])
		.optional()
		.describe(
			"split: 2 = vocals and music (default), 5 = the main instruments too, 12 = every instrument, with MIDI",
		),
	shape: z.enum(["16:9", "9:16", "4:3", "3:4"]).optional(),
	title: z.string().max(80).optional().describe("Names the file"),
});
export type SongInput = z.infer<typeof songInput>;
