// The thinking levels, weakest first, as people read them on the website and in Telegram.
export const effortNames = {
	none: "Off",
	minimal: "Minimal",
	low: "Low",
	medium: "Medium",
	high: "High",
	xhigh: "Extra high",
	max: "Max",
};
export type Effort = keyof typeof effortNames;
export const EFFORTS = Object.keys(effortNames) as Effort[];
