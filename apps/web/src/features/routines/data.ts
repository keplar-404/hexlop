import { api } from "@/lib/api";
import { refreshDrafts } from "./inbox";
import { idb, json, load, useEntry, useStore } from "./routine-store";

export type ListRes = Awaited<
	ReturnType<Awaited<ReturnType<typeof api.api.routines.$get>>["json"]>
>;
export type RoutineItem = ListRes["routines"][number];
type PageRes = Awaited<
	ReturnType<
		Awaited<ReturnType<(typeof api.api.routines)[":id"]["$get"]>>["json"]
	>
>;
export type RoutinePage = Extract<PageRes, { routine: unknown }>;
type RunsRes = Awaited<
	ReturnType<
		Awaited<
			ReturnType<(typeof api.api.routines.agent)[":id"]["runs"]["$get"]>
		>["json"]
	>
>;
export type AgentRun = Extract<RunsRes, { runs: unknown }>["runs"][number];

const fetchList = () => api.api.routines.$get().then((r) => json<ListRes>(r));
const fetchPage = (id: string) =>
	api.api.routines[":id"]
		.$get({ param: { id } })
		.then((r) => json<RoutinePage>(r));

// Sidebar list: no polling, it would keep Neon awake.
export const useRoutines = () => useEntry("list", fetchList);
const LIVE_MS = 90_000;
const STUCK_MS = 60 * 60_000;
export const useRoutine = (id: string | undefined) =>
	useEntry(
		id ? `routine:${id}` : undefined,
		() => fetchPage(id as string),
		(d) =>
			d?.runs.some((r) =>
				// A run that never ended (e.g. it failed to start) stops polling after an hour.
				r.status === "running" || !r.endedAt
					? Date.now() - new Date(r.startedAt).getTime() < STUCK_MS
					: Date.now() - new Date(r.endedAt).getTime() < LIVE_MS,
			)
				? 4_000
				: undefined,
	);

export type ChartQuery = {
	unit: "day" | "week" | "month" | "year";
	from: string;
	to: string;
};
// Chart bars: cached per range, no polling.
export const useRoutineChart = (id: string, q: ChartQuery) =>
	useEntry(`chart:${id}:${q.unit}:${q.from}:${q.to}`, () =>
		api.api.routines[":id"].chart
			.$get({ param: { id }, query: q })
			.then((r) =>
				json<{ bars: { at: string; ok: number; failed: number }[] }>(r),
			),
	);

const fetchRuns = (id: string) =>
	api.api.routines.agent[":id"].runs
		.$get({ param: { id } })
		.then((r) => json<{ runs: AgentRun[] }>(r));
// One agent's runs: polled only while one runs; else on focus (Neon may sleep).
export const useAgentRuns = (agentId: string | undefined) =>
	useEntry(
		agentId ? `runs:${agentId}` : undefined,
		() => fetchRuns(agentId as string),
		(d) => (d?.runs.some((r) => r.status === "running") ? 4_000 : undefined),
	);
export const refreshAgentRuns = (agentId: string) =>
	void load(`runs:${agentId}`, () => fetchRuns(agentId), true);

// Also the "Needs you" inbox: a routine change can add or end drafts.
export function refreshRoutines(id?: string) {
	void load("list", fetchList, true);
	refreshDrafts();
	if (id) void load(`routine:${id}`, () => fetchPage(id), true);
}

export function forgetRoutine(id: string) {
	const key = `routine:${id}`;
	useStore.setState((s) => {
		const { [key]: _, ...entries } = s.entries;
		const list = entries.list?.data as ListRes | undefined;
		if (list)
			entries.list = {
				...entries.list,
				data: { routines: list.routines.filter((r) => r.id !== id) },
			};
		return { entries };
	});
	void idb("readwrite", (s) => s.delete(key)).catch(() => {});
	void load("list", fetchList, true);
}
