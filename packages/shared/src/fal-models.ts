// Models we run on fal.ai, beside OpenRouter's (models.ts): only ones OpenRouter doesn't have. They always run
// on our key and cost credits. Prices: USD from each model's fal.ai page, 2027-01-01. `run`: fal's endpoint.
// The ids start with `fal/`, so none of them is ever sent to OpenRouter.
type Maker = { id: string; name: string; maker: string };
type Image = Maker & {
	run: string;
	price: number;
	// Only where the price of an edit doesn't depend on the size of the user's picture.
	edit?: { run: string; price: number };
};
type Video = Maker & {
	run: string;
	price: Record<"480p" | "720p" | "1080p", number>;
	extra?: object;
};
type Music = Maker & { song: number; remix: { run: string; price: number } };

export const falModels = {
	image: [
		{
			id: "fal/ideogram-4.6",
			name: "Ideogram 4.6",
			maker: "ideogram",
			run: "ideogram/v4.6",
			price: 0.06,
		},
		{
			id: "fal/qwen-image-3.5",
			name: "Qwen Image 3.5",
			maker: "qwen",
			run: "alibaba/qwen-image-3.5/text-to-image",
			price: 0.012,
			// $0.008 for the picture read, up to $0.024 for the one made.
			edit: { run: "alibaba/qwen-image-3.5/edit", price: 0.032 },
		},
	] as Image[],
	video: [
		{
			id: "fal/kling-4",
			name: "Kling 4.0",
			maker: "kling",
			run: "kling/v4/text-to-video",
			price: { "480p": 0.157, "720p": 0.157, "1080p": 0.235 },
		},
		{
			id: "fal/kling-4-flash",
			name: "Kling 4.0 Flash",
			maker: "kling",
			run: "kling/v4/flash/text-to-video",
			price: { "480p": 0.094, "720p": 0.094, "1080p": 0.094 },
		},
		{
			id: "fal/pixverse-7",
			name: "PixVerse V7",
			maker: "pixverse",
			run: "pixverse/v7/text-to-video",
			price: { "480p": 0.03552, "720p": 0.07104, "1080p": 0.14208 },
			// Sound costs nothing more.
			extra: { generate_audio_switch: true },
		},
	] as Video[],
	// `song`: one song from lyrics, or one instrumental. The version also decides which remix model runs.
	music: [
		{
			id: "fal/mureka-9",
			name: "Mureka V9",
			maker: "mureka",
			song: 0.045,
			remix: { run: "mureka/v8/song/remix", price: 0.2 },
		},
		{
			id: "fal/mureka-9.6",
			name: "Mureka V9.6",
			maker: "mureka",
			song: 0.15,
			remix: { run: "mureka/v9.5/song/remix", price: 0.5 },
		},
	] as Music[],
};

export const falModel = <K extends keyof typeof falModels>(
	kind: K,
	id: unknown,
) =>
	(falModels[kind] as (typeof falModels)[K][number][]).find((m) => m.id === id);
