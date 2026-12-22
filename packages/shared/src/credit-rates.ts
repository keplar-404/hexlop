// Credit math with no server imports, so the browser can show prices too.
export const MARKUP = 2; // chat: 2x list price (see credits.ts for why)

// Media costs more per call than chat; voice typing in the prompt bar costs less.
export const MEDIA_MARKUP = 2;

// Whole credits for a media call that cost `usd` (from mediaModels or OpenRouter's usage.cost).
export const mediaCredits = (usd: number, markup = MEDIA_MARKUP) =>
	usd > 0 ? Math.ceil(usd * 1000 * markup) : 0;

// For the model picker: a typical message (10K tokens in, 1K out, nothing cached), in credits.
export const messageCredits = (price: [number, number, number]) =>
	((10_000 * price[0] + 1_000 * price[1]) / 1e6) * 1000 * MARKUP;

// "about 38 credits a message", "under 1 credit a message".
export const creditsLabel = (credits: number, per: string) =>
	credits < 1
		? `under 1 credit ${per}`
		: `about ${Math.round(credits).toLocaleString("en-US")} credits ${per}`;
