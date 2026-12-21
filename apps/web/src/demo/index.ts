"use client";

// Demo mode (development only): fills the app with made-up data, read only.
// Separate from the app: loaded only by src/instrumentation-client.ts. To remove it, delete this
// folder and that file; no app file refers to it.
// It wraps window.fetch while switched on: backend reads come from ./data, every write is refused.

import { toast } from "sonner";

// The backend's address, read the same way the app does (no import from the app).
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787";

const KEY = "k4.demo";
export const demoOn = () =>
	process.env.NODE_ENV === "development" &&
	typeof window !== "undefined" &&
	localStorage.getItem(KEY) === "1";

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json" },
	});

type Data = typeof import("./data");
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
const iso = (ms: number | null) =>
	ms === null ? null : new Date(ms).toISOString();

// A backend GET answered from the demo data, or undefined to let it through.
function answer(
	d: Data,
	path: string,
	q: URLSearchParams,
): Response | undefined {
	const parts = path.split("/").filter(Boolean); // ["api", ...]
	const needs = (ri: number) =>
		d.approvals.filter((a) => a.routine === ri).length;
	const agentNeeds = (agentId: string) =>
		d.routines.reduce(
			(n, r, ri) => n + (r.agentId === agentId ? needs(ri) : 0),
			0,
		);

	if (path === "/api/chats")
		return json({
			chats: d.agents
				.map((a) => ({
					id: a.id,
					title: a.title,
					admin: a.admin,
					avatar: a.avatar,
					blurb: a.blurb,
					updatedAt: iso(d.updatedAt(a.id)),
					attention: agentNeeds(a.id),
					status: d.lastReply(a.id),
				}))
				.sort((a, b) => Number(b.admin) - Number(a.admin)),
		});
	if (parts[1] === "chats" && parts.length === 3) {
		const h = d.chatHistory(parts[2]);
		if (!h) return json({ error: "Not found" }, 404);
		// Like the backend: with ?after=, only the events past that line (the rest is cached).
		const after = q.get("after");
		return json(
			after === null
				? h
				: {
						...h,
						events: h.events.filter(
							(e) =>
								(e.meta as { position: { line: number } }).position.line >
								Number(after),
						),
					},
		);
	}
	if (path === "/api/groups")
		return json({
			groups: d.groups.map((g) => ({
				...g,
				updatedAt: iso(d.updatedAt(g.id)),
				attention: 0,
				status: d.lastReply(g.id),
				admin: d.agents[0].id,
			})),
		});
	if (path === "/api/files/list") return json({ files: [] });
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

// Installed once, at load, before the app's first request.
if (demoOn()) {
	const real = window.fetch.bind(window);
	const api = new URL(API_URL).origin;
	let data: Promise<Data> | undefined;
	window.fetch = async (input, init) => {
		const url = new URL(
			typeof input === "string" || input instanceof URL ? input : input.url,
			location.href,
		);
		const method = (
			init?.method ?? (input instanceof Request ? input.method : "GET")
		).toUpperCase();
		const backend = url.origin === api && url.pathname.startsWith("/api/");
		const agent =
			url.origin === location.origin && url.pathname.startsWith("/eve/");
		// Read only: no writes to the backend, and no messages to agents.
		if ((backend || agent) && method !== "GET") {
			toast("Demo mode is read-only", { id: "demo-read-only" });
			return json({ error: "Demo mode is read-only" }, 403);
		}
		// Starting the cloud computer is a GET (it starts or resumes it): refused too.
		if (backend && url.pathname === "/api/me/computer") {
			toast("Demo mode is read-only", { id: "demo-read-only" });
			return json({ error: "Demo mode is read-only" }, 403);
		}
		// Demo chats have no eve session: never ask eve about them.
		if (agent && url.pathname.includes("demo-session-"))
			return json({ error: "Demo session" }, 404);
		if (backend) {
			data ??= import("./data");
			const res = answer(await data, url.pathname, url.searchParams);
			if (res) return res;
		}
		return real(input, init);
	};
}

// The terminal is a WebSocket, not fetch: refuse it with a socket that closes at once.
// A class (not a function) so `new WebSocket(...)` keeps working for every other socket.
if (demoOn()) {
	const RealSocket = window.WebSocket;
	window.WebSocket = class extends RealSocket {
		// biome-ignore lint/correctness/noUnreachableSuper: the terminal path returns a stand-in object, which JS allows without super()
		constructor(url: string | URL, protocols?: string | string[]) {
			if (!String(url).includes("/api/terminal")) {
				super(url, protocols);
				return;
			}
			toast("Demo mode is read-only", { id: "demo-read-only" });
			const closed = Object.assign(new EventTarget(), {
				readyState: RealSocket.CLOSED,
				binaryType: "blob",
				send() {},
				close() {},
			}) as unknown as WebSocket;
			setTimeout(() => {
				const e = new CloseEvent("close", { code: 1008, reason: "Demo mode" });
				closed.onclose?.(e);
				closed.dispatchEvent(e);
			});
			// biome-ignore lint/correctness/noConstructorReturn: hand back the closed stand-in instead of a socket
			return closed;
		}
	};
}

// Dev-only switch, bottom right: a plain button added to the page (no app component).
// Switching clears the browser's cached copies and reloads, so demo data never mixes with real data.
if (process.env.NODE_ENV === "development" && typeof window !== "undefined") {
	const add = () => {
		const on = demoOn();
		const b = document.createElement("button");
		b.type = "button";
		b.textContent = on ? "Demo data · read-only" : "Demo data";
		b.style.cssText = [
			"position:fixed",
			"right:64px",
			"bottom:16px",
			"z-index:2147483000",
			"padding:6px 14px",
			"border-radius:9999px",
			"font:500 13px/1.2 Inter,system-ui,sans-serif",
			"cursor:pointer",
			"box-shadow:0 4px 12px rgb(0 0 0 / .4)",
			on
				? "background:var(--primary,#ea580c);color:var(--primary-foreground,#fff);border:0"
				: "background:var(--background,#0a0a0a);color:var(--foreground,#f5f5f5);border:1px solid var(--border,#333)",
		].join(";");
		b.onclick = async () => {
			if (on) localStorage.removeItem(KEY);
			else localStorage.setItem(KEY, "1");
			await Promise.all(
				["k4-routines", "k4-chats"].map(
					(name) =>
						new Promise((r) => {
							const req = indexedDB.deleteDatabase(name);
							req.onsuccess = req.onerror = req.onblocked = r;
						}),
				),
			);
			location.reload();
		};
		document.body.append(b);
	};
	if (document.readyState === "loading")
		document.addEventListener("DOMContentLoaded", add);
	else add();
}
