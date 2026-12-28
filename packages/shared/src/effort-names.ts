import type { Effort } from "./models";

// The thinking levels as people read them, on the website and in Telegram.
export const effortNames: Record<Effort, string> = {
	none: "Off",
	minimal: "Minimal",
	low: "Low",
	medium: "Medium",
	high: "High",
	xhigh: "Extra high",
};
