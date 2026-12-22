// Demo answers for the routine routes: list, agent runs, one routine, its chart.
import { type Data, iso, json } from "./json";

type Unit = "day" | "week" | "month" | "year";
const ymd = (d: Date) =>
	`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const local = (s: string) => {
	const [y, m, d] = s.split("-").map(Number);
	return new Date(y, m - 1, d);
};
function trunc(d: Date, unit: Unit) {
	const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
	if (unit === "week") x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
	if (unit === "month") x.setDate(1);
	if (unit === "year") x.setMonth(0, 1);
	return x;
}
function next(d: Date, unit: Unit) {
	const x = new Date(d);
	if (unit === "day") x.setDate(x.getDate() + 1);
	if (unit === "week") x.setDate(x.getDate() + 7);
	if (unit === "month") x.setMonth(x.getMonth() + 1);
	if (unit === "year") x.setFullYear(x.getFullYear() + 1);
	return x;
}

export function routineAnswer(
	d: Data,
	path: string,
	parts: string[],
	q: URLSearchParams,
	needs: (ri: number) => number,
): Response | undefined {
	if (path === "/api/routines")
		return json({
			routines: d.routines.map((r, ri) => ({
				id: r.id,
				name: r.name,
				enabled: r.enabled,
				startAt: r.startAt,
				repeat: r.repeat,
				agentId: r.agentId,
				needs: needs(ri),
				lastRun: iso(d.runs.find((x) => x.routine === ri)?.startedAt ?? null),
				app: r.app,
			})),
		});
	if (path === "/api/routines/approvals")
		return json({
			approvals: d.approvals.map((a) => ({
				...a,
				routineId: d.routines[a.routine].id,
				routineName: d.routines[a.routine].name,
				agentId: d.routines[a.routine].agentId,
			})),
		});
	if (parts[1] === "routines" && parts[2] === "agent") {
		const agentId = parts[3];
		return json({
			runs: d.runs
				.filter((x) => d.routines[x.routine].agentId === agentId)
				.slice(0, 50)
				.map((x) => ({
					id: x.id,
					routineId: d.routines[x.routine].id,
					routine: d.routines[x.routine].name,
					chatId: x.chatId,
					trigger: x.trigger,
					status: x.status,
					startedAt: iso(x.startedAt),
					endedAt: iso(x.endedAt),
					reply: x.reply,
					input: d.routines[x.routine].instructions,
					steps: x.steps,
					needs: d.approvals.filter((a) => a.runId === x.id).length,
				})),
		});
	}
	if (parts[1] === "routines" && parts.length >= 3) {
		const ri = d.routines.findIndex((r) => r.id === parts[2]);
		if (ri < 0) return json({ error: "Not found" }, 404);
		const mine = d.runs.filter((x) => x.routine === ri);
		if (parts[3] === "chart") {
			const unit = (q.get("unit") ?? "day") as Unit;
			const counts = new Map<string, { ok: number; failed: number }>();
			for (const x of mine) {
				const k = ymd(trunc(new Date(x.startedAt), unit));
				const c = counts.get(k) ?? { ok: 0, failed: 0 };
				if (x.status === "ok") c.ok++;
				if (x.status === "failed") c.failed++;
				counts.set(k, c);
			}
			const bars = [];
			const end = trunc(local(q.get("to") ?? ymd(new Date())), unit);
			for (
				let b = trunc(local(q.get("from") ?? ymd(new Date())), unit);
				b <= end;
				b = next(b, unit)
			)
				bars.push({
					at: ymd(b),
					...(counts.get(ymd(b)) ?? { ok: 0, failed: 0 }),
				});
			return json({ bars });
		}
		const r = d.routines[ri];
		return json({
			routine: {
				...r,
				timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
				nextRunAt:
					r.enabled && r.startAt ? iso(Date.now() + 3 * 3_600_000) : null,
			},
			stats: {
				runs: mine.length,
				ok: mine.filter((x) => x.status === "ok").length,
				failed: mine.filter((x) => x.status === "failed").length,
				needsYou: needs(ri),
			},
			runs: mine.slice(0, 50).map((x) => ({
				id: x.id,
				chatId: x.chatId,
				trigger: x.trigger,
				status: x.status,
				error: x.error,
				startedAt: iso(x.startedAt),
				endedAt: iso(x.endedAt),
				summary: x.reply,
			})),
			approvals: d.approvals.filter((a) => a.routine === ri),
		});
	}
	return undefined;
}
