import { reserve, settle } from "@repo/shared/credit-holds";
import { mediaCredits } from "@repo/shared/credit-prices";
import { mediaModels, NO_TRAINING } from "@repo/shared/models";
import { DAY_MS, overLimit } from "@repo/shared/rate-limit";
import { db } from "./db";

export async function openrouter(
	path: string,
	body?: object,
	timeoutMs = 60_000,
	// The user's own OpenRouter key; else ours.
	apiKey = process.env.OPENROUTER_API_KEY,
) {
	const ours = apiKey === process.env.OPENROUTER_API_KEY;
	const { provider } = (body ?? {}) as { provider?: object };
	const sent =
		ours && body
			? { ...body, provider: { ...provider, ...NO_TRAINING } }
			: body;
	for (let attempt = 1; ; attempt++) {
		const res = await fetch(`https://openrouter.ai/api/v1/${path}`, {
			method: sent === undefined ? "GET" : "POST",
			headers: {
				authorization: `Bearer ${apiKey}`,
				"content-type": "application/json",
			},
			body: sent === undefined ? undefined : JSON.stringify(sent),
			signal: AbortSignal.timeout(timeoutMs),
		});
		if (res.ok || attempt === 3 || (res.status !== 429 && res.status < 500))
			return res;
		await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
	}
}

const QUOTA = {
	image: 20,
	video: 3,
	music: 10,
	song: 30,
	speech: 30 * 60,
	transcribe: 60 * 60,
	visual: 20,
	// Runs of the file tools, and pages a vision model searched for assets.
	files: 200,
	find: 60,
};

export const overQuota = (
	userId: string,
	kind: keyof typeof QUOTA,
	amount: number,
) => overLimit(db(), `media:${kind}:${userId}`, QUOTA[kind], DAY_MS, amount);

export const NO_CREDITS =
	"You're out of credits for this. Choose a plan or buy a credit pack in Settings > Plan & usage.";
// For media with a picker: a model of their own key needs no credits.
export const NO_CREDITS_PICK = `${NO_CREDITS} Or pick a model of your own API key in the prompt bar.`;

// Reserves a media call's expected cost before it runs (null = not enough credits), like a turn's hold.
// pay() charges the real cost once; free() releases an unpaid hold and is a no-op after pay():
// call it in `finally`. A hold nobody frees (a crash) expires on its own.
export async function holdMedia(userId: string, usd: number) {
	const owner = `media:${crypto.randomUUID()}`;
	const need = mediaCredits(usd);
	const got = need > 0 ? await reserve(db(), userId, owner, owner, need) : 0;
	const hold = heldMedia(userId, owner, usd);
	if (got >= need) return hold;
	await hold.free();
	return null;
}

// A hold by its owner: a workflow makes it in one step and pays in a later one.
export function heldMedia(userId: string, owner: string, usd: number) {
	return {
		owner,
		// `key` makes a retried step pay once.
		// A missing or bad real cost (NaN) pays the held estimate, never 0.
		pay: (realUsd: number, note: string, key = owner) =>
			settle(
				db(),
				userId,
				owner,
				key,
				mediaCredits(Number.isFinite(realUsd) ? realUsd : usd),
				"media",
				note,
			),
		free: () => settle(db(), userId, owner, owner, 0, "media").catch(() => {}),
	};
}

// OpenRouter's real cost of a chat completion, in USD.
export const usageCost = (body: unknown) =>
	Number((body as { usage?: { cost?: number } }).usage?.cost) || 0;

// shortcut: per instance, like the web picker's daily copy.
type ImageList = { all: Map<string, string>; editors: Set<string> };
let images: { at: number; list: Promise<ImageList | null> } | undefined;
function imageList() {
	if (!images || Date.now() - images.at > DAY_MS)
		images = {
			at: Date.now(),
			list: openrouter("images/models", undefined, 20_000)
				.then(async (res) => {
					if (!res.ok) throw new Error(String(res.status));
					const { data } = (await res.json()) as {
						data: {
							id: string;
							name: string;
							architecture?: { input_modalities?: string[] };
						}[];
					};
					return {
						// "Google: Nano Banana 2" → "Nano Banana 2"
						all: new Map(
							data.map((m) => [m.id, m.name.split(": ").pop() ?? m.name]),
						),
						editors: new Set(
							data
								.filter((m) =>
									m.architecture?.input_modalities?.includes("image"),
								)
								.map((m) => m.id),
						),
					};
				})
				.catch(() => {
					images = undefined;
					return null;
				}),
		};
	return images.list;
}

// Id → name of every image model; null when the list can't be read.
export const imageNames = async () => (await imageList())?.all ?? null;

// Only OpenRouter's image models make images: a text model id never reaches the image API.
// List unavailable: only our priced defaults.
export async function isImageModel(model: string) {
	const list = await imageList();
	return list
		? list.all.has(model)
		: mediaModels.image.some((m) => m.id === model);
}

export async function canEditImages(model: string) {
	const list = await imageList();
	// List unavailable: let OpenRouter decide.
	return !list || list.editors.has(model);
}
