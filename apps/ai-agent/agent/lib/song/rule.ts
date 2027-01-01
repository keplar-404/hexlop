import type { falModels } from "@repo/shared/fal-models";
import type { SongInput } from "./input";

export const MB = 1024 * 1024;

// A file the call needs: sent as its link, or handed to Mureka first (`purpose`), which gives an id for it.
export type SongFile = {
	field: string;
	purpose?: string;
	types: RegExp;
	max: number;
};
// How one action runs: what it can't do without, fal's endpoint, and its price in USD.
export type Rule = {
	needs: (keyof SongInput)[];
	run: string;
	usd: number;
	body: Record<string, unknown>;
	file?: SongFile;
	maxLyrics?: number;
};
export type Ask = {
	input: SongInput;
	mureka: (typeof falModels)["music"][number];
	// The file's type, where it decides the call.
	type: string;
};

export const audio = (
	field: string,
	purpose?: string,
	max = 10 * MB,
): SongFile => ({ field, purpose, types: /^audio\//, max });

// Mureka counts in milliseconds.
export const ms = (s: number | undefined) =>
	s === undefined ? undefined : Math.round(s * 1000);
