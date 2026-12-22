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

import { answer } from "./answer";
import { type Data, json } from "./json";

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
