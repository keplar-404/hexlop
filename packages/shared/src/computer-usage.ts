// What the computer and each agent on it use right now. Never wakes it or keeps it on.
import { agentChats } from "./agent-chats";
import { type AgentUse, probe } from "./computer-probe";
import type { Db } from "./db";

export async function computerUsage(db: Db, userId: string, sandboxId: string) {
	const { Sandbox } = await import("e2b");
	const start = new Date(Date.now() - 10 * 60_000);
	const [points, uses] = await Promise.all([
		// It can turn off between the power check and here: then there are just no numbers.
		Sandbox.getMetrics(sandboxId, { start }).catch(() => []),
		// A short timeout can't shorten a running computer's, and doesn't extend it.
		Sandbox.connect(sandboxId, { timeoutMs: 1_000 })
			.then(probe)
			.catch(() => null),
	]);
	// No memory: its desktop was closed and only its place is still kept.
	const agents = (uses ?? []).filter(
		(u) => u.name !== "user" && (u.mb > 0 || u.state !== "idle"),
	);
	const chats = await agentChats(
		db,
		userId,
		agents.map((u) => u.name),
	);
	const last = points.at(-1);
	return {
		history: points.map((p) => ({
			t: p.timestamp.getTime(),
			cpu: Math.round(p.cpuUsedPct),
			mem: Math.round((p.memUsed / p.memTotal) * 100),
		})),
		now: last && {
			cpu: Math.round(last.cpuUsedPct),
			memUsed: last.memUsed,
			memTotal: last.memTotal,
			diskUsed: last.diskUsed,
			diskTotal: last.diskTotal,
		},
		mine: uses?.find((u) => u.name === "user") ?? null,
		seen: !!uses, // false: the agents couldn't be read, which isn't the same as none
		agents: agents.map((u, i) => ({
			...u,
			...(chats[i] ?? { title: "Agent" }),
		})),
	};
}

// Why the computer can't change size now: a move closes every desktop, so not knowing is a no.
export function moveBlocked(use: {
	seen: boolean;
	agents: Pick<AgentUse, "state">[];
}) {
	if (!use.seen)
		return {
			error: "Couldn't check your computer. Try again in a moment.",
			status: 503,
		} as const;
	if (use.agents.some((a) => a.state === "working"))
		return {
			error: "Agents are working on it. Try again when they finish.",
			status: 409,
		} as const;
}
