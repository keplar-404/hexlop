import type { EveToolPart } from "eve/react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { COMPUTER_CHANGED } from "@/features/computer/monitor-data";
import { api } from "@/lib/api";
import { isOn } from "./computer-is-on";
import { useKeepOn } from "./computer-keep-on";
import { usePowerOffWatch } from "./computer-power-off";
import { useVideoEnd } from "./computer-video-end";

type View = { url: string; video: string; desktop: string; startedAt: string };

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
	// One live view per screen seen; only the shown one streams.
	const [views, setViews] = useState<Record<string, View>>({});
	// Off until we know it's on: opening the tab must not start (and bill) the computer.
	const [paused, setPaused] = useState(true);
	// Turned off while a view was being fetched: that answer is about a computer that was still on.
	const asked = useRef(0);
	const key = session ?? "";
	const view = paused ? undefined : views[key];
	// "" = fine; otherwise why the computer couldn't start.
	const [error, setError] = useState("");
	const [control, setControl] = useState(false);
	const [attempt, setAttempt] = useState(0);
	useKeepOn(control);
	const turnOn = () => {
		setPaused(false);
		setAttempt((a) => a + 1);
	};
	const off = () => {
		asked.current++;
		setPaused(true);
		setControl(false);
		setViews({});
	};
	const { noVideo, videoEnded } = useVideoEnd(off, () => {
		setViews({});
		turnOn();
	});
	const turningOff = usePowerOffWatch(steps, off, turnOn);
	const showIfOn = () => isOn().then((on) => on && turnOn());
	// biome-ignore lint/correctness/useExhaustiveDependencies: once per mount
	useEffect(() => {
		void showIfOn();
	}, []);
	// The idle timer turned it off, or an agent's next step turned it on again: follow. Asking never wakes it.
	// biome-ignore lint/correctness/useExhaustiveDependencies: these only set state
	useEffect(() => {
		if (paused !== busy || turningOff) return;
		const t = setInterval(
			() => (paused ? showIfOn() : isOn().then((on) => on === false && off())),
			paused ? 10_000 : 60_000,
		);
		return () => clearInterval(t);
	}, [paused, busy, turningOff]);
	const retries = useRef(0);
	// Changed in Settings: the open live views may point at a computer that is off or gone.
	useEffect(() => {
		const changed = () => {
			off();
			void showIfOn();
		};
		window.addEventListener(COMPUTER_CHANGED, changed);
		return () => window.removeEventListener(COMPUTER_CHANGED, changed);
	});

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
		const mine = asked.current;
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
				if (!live || mine !== asked.current) return;
				setViews((vs) =>
					vs[key]?.desktop === next.desktop ? vs : { ...vs, [key]: next },
				);
				if (
					next.desktop === "yours" &&
					session &&
					// The agent's screen can take over a minute (a full computer waits for room):
					// keep asking while it works, or the user is left on their own empty desktop.
					(busy || (retries.current > 0 && retries.current < 15))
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
		// Drop the stream first: traffic wakes a computer made before 2026-12-23 (computer-boot.ts).
		off();
		const res = await api.api.me.computer.pause.$post().catch(() => undefined);
		if (!res?.ok) toast.error("Could not stop the computer. Try again.");
	}

	return {
		views,
		key,
		view,
		noVideo,
		videoEnded,
		error,
		control,
		setControl,
		paused,
		turnOn,
		pause,
	};
}
