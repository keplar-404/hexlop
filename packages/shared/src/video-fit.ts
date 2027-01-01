// What a video model accepts where it is narrower than the video tool's range (2-15 s, 480p-1080p,
// 16:9/9:16/1:1), from OpenRouter /api/v1/videos/models on 2026-12-22 and fal.ai on 2027-01-01. A request moves to the
// nearest size the model takes, so it neither fails nor is priced at a size it can't make.
type Res = "480p" | "720p" | "1080p";
type Ask = { seconds: number; resolution: Res; aspectRatio: string };

const LIMITS: Record<
	string,
	{ res?: Res[]; secs?: number[]; minSecs?: number; aspects?: string[] }
> = {
	"google/veo-3.1-lite": {
		res: ["720p", "1080p"],
		secs: [4, 6, 8],
		aspects: ["16:9", "9:16"],
	},
	"bytedance/seedance-2.0-mini": { res: ["480p", "720p"], minSecs: 4 },
	"fal/kling-4": { res: ["720p", "1080p"], minSecs: 3 },
	"fal/kling-4-flash": { res: ["720p"], minSecs: 3 },
	"fal/pixverse-7": { minSecs: 3 },
};

const ORDER: Res[] = ["480p", "720p", "1080p"];
const nearest = <T>(list: T[], at: (x: T) => number, want: number) =>
	list.reduce((a, b) =>
		Math.abs(at(b) - want) < Math.abs(at(a) - want) ? b : a,
	);

export function fitVideo<T extends Ask>(model: string, a: T): T {
	const l = LIMITS[model];
	if (!l) return a;
	const resolution =
		!l.res || l.res.includes(a.resolution)
			? a.resolution
			: nearest(l.res, (r) => ORDER.indexOf(r), ORDER.indexOf(a.resolution));
	let seconds = l.secs ? nearest(l.secs, (s) => s, a.seconds) : a.seconds;
	if (l.minSecs) seconds = Math.max(l.minSecs, seconds);
	const aspectRatio =
		!l.aspects || l.aspects.includes(a.aspectRatio)
			? a.aspectRatio
			: (l.aspects[0] ?? a.aspectRatio);
	return { ...a, seconds, resolution, aspectRatio } as T;
}
