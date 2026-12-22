import type { EveToolPart } from "eve/react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { usePowerOffWatch } from "./computer-power-off";

type View = { url: string; desktop: string; startedAt: string };

// The cloud computer behind the Computer tab: its live views per screen, on/off, errors.
// Off until known to be on: opening the tab must not start (and bill) it.
export function useComputer({
	session,
	busy,
	steps,
}: {
	session?: string;
	busy: boolean;
	steps: EveToolPart[];
}) {
	// One live view per screen seen, kept connected so switching is instant.
	// ponytail: hidden screens keep streaming (max 5); drop the oldest if bandwidth matters.
	const [views, setViews] = useState<Record<string, View>>({});
	const key = session ?? "";
	const view = views[key];
	// "" = fine; otherwise why the computer couldn't start.
	const [error, setError] = useState("");
	const [control, setControl] = useState(false);
	const [attempt, setAttempt] = useState(0);
	// Off until we know it's on: opening the tab must not start (and bill) the computer.
	const [paused, setPaused] = useState(true);
	const [expanded, setExpanded] = useState(false);
	const turnOn = () => {
		setPaused(false);
		setAttempt((a) => a + 1);
	};
	const off = () => {
		setPaused(true);
		setControl(false);
		setViews({});
	};
	// biome-ignore lint/correctness/useExhaustiveDependencies: once per mount
	useEffect(() => {
		api.api.me.computer.status
			.$get()
			.then((r) => (r.ok ? r.json() : null))
			.then((d) => d?.on && turnOn())
			.catch(() => {});
	}, []);
	// The idle timer pauses it (the open stream no longer wakes it, so it can't run unbilled):
	// show it off instead of a dead stream. Status checks don't wake it.
	// biome-ignore lint/correctness/useExhaustiveDependencies: off only sets state
	useEffect(() => {
		if (paused || busy) return;
		const t = setInterval(() => {
			api.api.me.computer.status
				.$get()
				.then((r) => (r.ok ? r.json() : null))
				.then((d) => {
					if (d && !d.on) {
						off();
					}
				})
				.catch(() => {});
		}, 60_000);
		return () => clearInterval(t);
	}, [paused, busy]);
	useEffect(() => {
		if (!expanded) return;
		const onKey = (e: KeyboardEvent) =>
			e.key === "Escape" && setExpanded(false);
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [expanded]);
	const retries = useRef(0);

	// biome-ignore lint/correctness/useExhaustiveDependencies: reset when the screen changes
	useEffect(() => {
		retries.current = 0;
	}, [session]);

	// biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` and `busy` are triggers
	useEffect(() => {
		// Paused: fetching a view would resume it. An agent starting resumes it anyway.
		if (paused && !busy) return;
		if (paused) setPaused(false);
		if (view?.desktop === "agent" || (view && !session)) return;
		let live = true;
		let timer: ReturnType<typeof setTimeout> | undefined;
		setError("");
		api.api.me.computer
			.$get({ query: session ? { session } : {} })
			.then(async (res) => {
				// 402 comes from the app-wide credits handler, not this route's type.
				if ((res.status as number) === 402)
					throw new Error(
						((await (res as Response).json()) as { error: string }).error,
					);
				if (!res.ok) throw new Error("");
				const next = await res.json();
				if (!live) return;
				setViews((vs) =>
					vs[key]?.desktop === next.desktop ? vs : { ...vs, [key]: next },
				);
				if (
					next.desktop === "yours" &&
					session &&
					(busy || retries.current > 0) &&
					retries.current < 15
				) {
					retries.current++;
					timer = setTimeout(() => setAttempt((a) => a + 1), 2000);
				}
			})
			.catch(
				(e) => live && setError(e.message || "Couldn't start your computer."),
			);
		return () => {
			live = false;
			clearTimeout(timer);
		};
	}, [attempt, session, busy]);

	async function pause() {
		// Drop the stream first: E2B resumes a paused computer when traffic reaches it.
		off();
		const res = await api.api.me.computer.pause.$post().catch(() => undefined);
		if (!res?.ok) toast.error("Could not stop the computer. Try again.");
	}

	usePowerOffWatch(steps, off, turnOn);
	return {
		views,
		key,
		view,
		error,
		control,
		setControl,
		paused,
		expanded,
		setExpanded,
		turnOn,
		pause,
	};
}
