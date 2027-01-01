import type { Turn } from "../meeting/reaction";
import type { VoiceLine } from "./line";
import type { Line } from "./prompt";

// A live voice answers all it hears, so a group needs the other one.
export const OTHERS = "others joined";

export type Ears = {
	hear: (pcm: Buffer) => void;
	// News for the talk from outside it, e.g. a finished job.
	tell: (text: string) => void;
};
export type Talk = {
	userId: string;
	brief: string;
	// Whose clock "in 20 minutes" is told by.
	timezone: string;
	// The call so far; what is said now is added to it.
	lines: Line[];
	note?: string;
	// The user themself is on the line, not somebody they sent the agent to.
	owner?: boolean;
	until: number;
	signal?: AbortSignal;
	open: (ears: Ears) => Promise<VoiceLine>;
	// Starts the work beside the talk and says how it went. Without it the talk ends and returns the task.
	handOver?: (task: string) => string;
	// A meeting: silence doesn't end it, and not all that is said there is for the agent.
	meeting?: {
		speaker: () => string;
		// Nobody else is there, so every word is for the agent.
		alone: () => boolean;
		forMe: (text: Promise<string>) => Promise<Turn | false> | true;
	};
	// Something still runs beside the talk: silence is waiting, not the end.
	waiting?: () => boolean;
	onLine?: (line: Line) => void;
};
