// Sizes a cloud computer can have, smallest first. E2B fixes CPU and memory per template, so each
// size is its own template (scripts/computer-template.ts builds them all). No server code here: the web reads it too.
// perMin keeps the same margin at every size: E2B bills $0.000014 per CPU and $0.0000045 per GB a second.
// More than 8 CPU or 8 GB needs E2B Pro and their support to raise the limit; then add a row.
import type { Plan } from "./credits";

export const SIZES = {
	"2x4": { cpu: 2, gb: 4, perMin: 8 },
	"4x8": { cpu: 4, gb: 8, perMin: 15 },
	"6x8": { cpu: 6, gb: 8, perMin: 20 },
	"8x8": { cpu: 8, gb: 8, perMin: 25 },
} as const;
export type Size = keyof typeof SIZES;
export const SIZE_IDS = Object.keys(SIZES) as [Size, ...Size[]];

// The biggest size a plan may pick, and what a computer starts with until the user picks one.
export const PLAN_SIZE: Record<Plan, Size> = {
	basic: "4x8",
	starter: "4x8",
	standard: "6x8",
	premium: "8x8",
};
// "up to 8 CPU, 8 GB RAM", as the plan cards say it.
export const planPower = (plan: Plan) => {
	const s = SIZES[PLAN_SIZE[plan]];
	return `Computer up to ${s.cpu} CPU, ${s.gb} GB RAM`;
};
export const canUse = (plan: Plan, size: Size) =>
	SIZE_IDS.indexOf(size) <= SIZE_IDS.indexOf(PLAN_SIZE[plan]);

export const templateOf = (size: Size) =>
	size === "4x8" ? "hexlop-desktop" : `hexlop-desktop-${size}`;

// A finished run's price, from the size E2B says it ran at (4 CPU/8 GB when it doesn't say).
export const perMinOf = (cpu?: number, memoryMB?: number) =>
	Object.values(SIZES).find((s) => s.cpu === cpu && s.gb * 1024 === memoryMB)
		?.perMin ?? SIZES["4x8"].perMin;
