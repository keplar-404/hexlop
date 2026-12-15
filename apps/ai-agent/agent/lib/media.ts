import { mediaCredits, reserve, settle } from "@repo/shared/credits";
import { DAY_MS, overLimit } from "@repo/shared/rate-limit";
import { db } from "./db";

export async function openrouter(
	path: string,
	body?: unknown,
	timeoutMs = 60_000,
) {
	for (let attempt = 1; ; attempt++) {
		const res = await fetch(`https://openrouter.ai/api/v1/${path}`, {
			method: body === undefined ? "GET" : "POST",
			headers: {
				authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
				"content-type": "application/json",
			},
			body: body === undefined ? undefined : JSON.stringify(body),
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
	speech: 30 * 60,
	transcribe: 60 * 60,
	visual: 20,
};

export const overQuota = (
	userId: string,
	kind: keyof typeof QUOTA,
	amount: number,
) => overLimit(db(), `media:${kind}:${userId}`, QUOTA[kind], DAY_MS, amount);

export const NO_CREDITS =
	"You're out of credits for this. Upgrade your plan in Settings > Plan & usage, or wait for the monthly refill.";

// Reserves a media call's expected cost before it runs (null = not enough credits), like a turn's hold.
// pay() charges the real cost once; free() releases an unpaid hold and is a no-op after pay():
// call it in `finally`. A hold nobody frees (a crash) expires on its own.
export async function holdMedia(userId: string, usd: number) {
	const owner = `media:${crypto.randomUUID()}`;
	const need = mediaCredits(usd);
	const got = need > 0 ? await reserve(db(), userId, owner, owner, need) : 0;
	const free = () =>
		settle(db(), userId, owner, owner, 0, "media").catch(() => {});
	if (got < need) {
		await free();
		return null;
	}
	return {
		// `key` makes a retried step pay once.
		// A missing or bad real cost (NaN) pays the held estimate, never 0.
		pay: (realUsd: number, note: string, key = owner) =>
			settle(
				db(),
				userId,
				owner,
				key,
				Number.isFinite(realUsd) ? mediaCredits(realUsd) : need,
				"media",
				note,
			),
		free,
	};
}

// OpenRouter's real cost of a chat completion, in USD.
export const usageCost = (body: unknown) =>
	Number((body as { usage?: { cost?: number } }).usage?.cost) || 0;

// shortcut: per instance, like the web picker's daily copy.
let editors: { at: number; ids: Promise<Set<string> | null> } | undefined;
async function imageEditors() {
	if (!editors || Date.now() - editors.at > DAY_MS)
		editors = {
			at: Date.now(),
			ids: openrouter("images/models", undefined, 20_000)
				.then(async (res) => {
					if (!res.ok) throw new Error(String(res.status));
					const { data } = (await res.json()) as {
						data: {
							id: string;
							architecture?: { input_modalities?: string[] };
						}[];
					};
					return new Set(
						data
							.filter((m) =>
								m.architecture?.input_modalities?.includes("image"),
							)
							.map((m) => m.id),
					);
				})
				.catch(() => {
					editors = undefined;
					return null;
				}),
		};
	return editors.ids;
}

export async function canEditImages(model: string) {
	const ids = await imageEditors();
	// List unavailable: let OpenRouter decide.
	return !ids || ids.has(model);
}
