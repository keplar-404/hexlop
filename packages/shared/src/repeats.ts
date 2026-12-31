// How often a routine runs. No imports: the web's client bundle uses it too.
export const REPEATS = [
	"once",
	"daily",
	"weekdays",
	"weekly",
	"monthly",
] as const;
export type Repeat = (typeof REPEATS)[number];
// Beside the start's own time: eight runs a day, so one routine can't use up a month's credits in days.
export const MAX_MORE_TIMES = 7;
