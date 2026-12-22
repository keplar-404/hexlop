"use client";

import { defaultRef, parseRef } from "@repo/shared/avatar";
import {
	LoaderCircleIcon,
	MaximizeIcon,
	MousePointerClickIcon,
	PowerIcon,
	XIcon,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { usePetted } from "@/components/avatar-hooks";
import { BotAvatar } from "@/components/bot-avatar";
import { RUNNING } from "@/components/chat/message-time";
import { useMemberScreens } from "@/components/chat/subagent-store";
import { ToolRow } from "@/components/chat/tool-row";
import { Button } from "@/components/ui/button";
import { ScrollEdges } from "@/components/ui/scroll-edges";
import { openSettings } from "@/features/credits/usage";
import { useGroups } from "@/features/groups/data";
import { api } from "@/lib/api";
import { useChatAvatarRef } from "@/lib/avatar";
import {
	useComputerBusy,
	useComputerSession,
	useComputerSteps,
} from "@/lib/chat-ui";

const FRONT = { x: 0, y: 0 };

export function ComputerPanel() {
	const chatId = usePathname().match(/^\/dashboard\/chat\/([^/]+)/)?.[1];
	// Group chat: every member gets a tab, and the face is the picked agent's own.
	const group = useGroups()?.find((g) => g.id === chatId);
	// One live view per screen seen, kept connected so switching is instant.
	// ponytail: hidden screens keep streaming (max 5); drop the oldest if bandwidth matters.
	const [views, setViews] = useState<
		Record<string, { url: string; desktop: string; startedAt: string }>
	>({});
	const screens = useMemberScreens();
	const [pick, setPick] = useState<string>();
	const faceId = group
		? ((pick && group.members[group.names.indexOf(pick)]) ??
			group.admin ??
			chatId)
		: chatId;
	const avatarRef = useChatAvatarRef(faceId);
	const own = useComputerSession();
	// ponytail: no auto-follow; add when users miss a member starting work.
	const session = (pick && screens.get(pick)) || own;
	// A member picked before it has used the computer here: say so instead of showing the Admin's screen.
	const noScreen = !!pick && !screens.has(pick);
	const key = session ?? "";
	const view = views[key];
	const busy = useComputerBusy();
	const steps = useComputerSteps();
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
	useEffect(() => {
		if (paused || busy) return;
		const t = setInterval(() => {
			api.api.me.computer.status
				.$get()
				.then((r) => (r.ok ? r.json() : null))
				.then((d) => {
					if (d && !d.on) {
						setPaused(true);
						setControl(false);
						setViews({});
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
	const screenRow = useRef<HTMLFieldSetElement>(null);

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
		setPaused(true);
		setControl(false);
		setViews({});
		const res = await api.api.me.computer.pause.$post().catch(() => undefined);
		if (!res?.ok) toast.error("Could not stop the computer. Try again.");
	}

	// The agent is turning it off: drop the stream first, like the power button,
	// or the open stream wakes the computer back up.
	const offing = useRef(new Set<string>());
	const turningOff = steps.some(
		(p) => p.name === "power_off_computer" && RUNNING.has(p.state),
	);
	for (const p of steps)
		if (p.name === "power_off_computer" && RUNNING.has(p.state))
			offing.current.add(p.callId);
	useEffect(() => {
		if (!turningOff) return;
		setPaused(true);
		setControl(false);
		setViews({});
	}, [turningOff]);
	// It failed: the computer is still on, so show it again.
	const failedKey = steps
		.filter(
			(p) =>
				offing.current.has(p.callId) &&
				!RUNNING.has(p.state) &&
				!(p.output as { paused?: boolean } | undefined)?.paused,
		)
		.map((p) => p.callId)
		.join();
	// biome-ignore lint/correctness/useExhaustiveDependencies: failedKey is the trigger
	useEffect(() => {
		if (!failedKey) return;
		for (const id of failedKey.split(",")) offing.current.delete(id);
		turnOn();
	}, [failedKey]);

	const url = view?.url;
	const srcOf = (k: string, u: string) =>
		control && k === key ? u : `${u}&view_only=true`;
	const uptime = useUptime(url ? view?.startedAt : undefined);

	const [petted, pet] = usePetted();
	// The face shows only the computer: booting, just started or finished, in use, waiting.
	const [cheer, setCheer] = useState(false);
	const was = useRef({ url: false, busy: false });
	useEffect(() => {
		const started = !!url && !was.current.url;
		const finished = !busy && was.current.busy;
		was.current = { url: !!url, busy };
		if (!started && !finished) return;
		setCheer(true);
		const t = setTimeout(() => setCheer(false), 6000);
		return () => {
			clearTimeout(t);
			setCheer(false);
		};
	}, [url, busy]);
	// A computer step waiting on an approval or a question (busy is true then too).
	const asking = steps.some((p) => p.interaction?.status === "open");
	const face = error
		? "blocked"
		: !paused && !url
			? "thinking"
			: asking
				? "waiting"
				: busy
					? "working"
					: cheer
						? "done"
						: "idle";
	// The halo behind the face mirrors the computer.
	// A faint light from behind the face, in the agent's own color; dimmer while it works,
	// so it reads as coming from the face. An error stays red.
	const halo = paused
		? "opacity-0"
		: error
			? "bg-destructive opacity-15"
			: !url || busy
				? "opacity-[0.06]"
				: "opacity-10";
	const haloColor = error
		? undefined
		: (parseRef(avatarRef) ?? parseRef(defaultRef(chatId ?? "")))?.color;
	return (
		<div className="flex h-full min-h-0 min-w-0 flex-col gap-3 scrollbar-thin scrollbar-gutter-stable overflow-y-auto overscroll-contain p-3 [scrollbar-width:auto]! *:shrink-0">
			{(group || screens.size > 0) && (
				// One sideways row, like the model picker's provider row: long member names don't wrap.
				<div className="relative min-w-0 shrink-0">
					<ScrollEdges target={screenRow} fade="from-background" />
					<fieldset
						ref={screenRow}
						className="m-0 flex min-w-0 gap-1 overflow-x-auto border-0 p-0 [scrollbar-width:none]"
						aria-label="Screens"
						onWheel={(ev) => {
							if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX))
								ev.currentTarget.scrollLeft += ev.deltaY;
						}}
					>
						{[
							undefined,
							...new Set([...(group?.names ?? []), ...screens.keys()]),
						].map((n) => (
							<Button
								key={n ?? ""}
								size="sm"
								variant={pick === n ? "secondary" : "ghost"}
								aria-pressed={pick === n}
								onClick={() => setPick(n)}
							>
								{n ?? "Admin"}
							</Button>
						))}
					</fieldset>
				</div>
			)}
			{/* Restyled, not moved: moving remounts the iframe and its stream. */}
			<div
				aria-hidden
				onClick={() => setExpanded(false)}
				className={expanded ? "fixed inset-0 z-40 bg-black/60" : "hidden"}
			/>
			{!expanded && chatId && (
				// The agent peeks over its computer.
				<div className="relative mt-7 h-0" aria-hidden>
					{/* Behind the card (z-0 < its z-1), so the card's edge hides its bottom third. */}
					<span className="pointer-events-none absolute right-28 -bottom-7 z-0 flex items-end gap-1.5">
						<span className="pointer-events-auto relative">
							{/* A soft halo that breathes while the agent drives the computer. */}
							<span
								className={`absolute inset-1 rounded-full blur-lg transition-opacity duration-700 ${halo}`}
								style={{ backgroundColor: haloColor }}
							/>
							{paused && (
								<span className="absolute -top-3 -right-1 animate-bounce font-bold text-muted-foreground text-xs [animation-duration:2.4s]">
									z<span className="text-[9px]">z</span>
								</span>
							)}
							<span className="contents" {...pet}>
								<BotAvatar
									chatId={faceId ?? chatId}
									avatar={avatarRef}
									size={44}
									live={!paused}
									// Asleep: a still face with closed eyes.
									asleep={paused}
									// The computer's state; it looks at you, not the cursor.
									state={face}
									mood={petted || face === "done" ? "happy" : undefined}
									lookAt={FRONT}
								/>
							</span>
						</span>
					</span>
				</div>
			)}
			<section
				aria-label="Your computer"
				className={`flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm ${expanded ? "fixed inset-4 z-50 shadow-2xl" : "relative z-1 shrink-0"}`}
			>
				<div className="flex h-11 shrink-0 items-center gap-2 px-3 text-xs">
					<span
						className={`size-2 rounded-full ${url ? "bg-emerald-500 shadow-[0_0_8px] shadow-emerald-500/60" : "bg-muted-foreground"}`}
						aria-hidden
					/>
					<span className="font-semibold text-sm">Cloud Computer</span>
					<span className="truncate text-muted-foreground">
						{url ? "Live" : paused || error ? "Off" : "Starting"}
						{view?.desktop === "agent" ? " · agent's desktop" : ""}
					</span>
					<span className="ml-auto font-mono text-muted-foreground tabular-nums">
						{uptime}
					</span>
					<div className="-mr-1 flex [&>button]:size-6">
						<Button
							size="icon-sm"
							variant={control ? "default" : "ghost"}
							disabled={!url}
							aria-pressed={control}
							aria-label={control ? "Give control back" : "Take control"}
							title={control ? "Give control back" : "Take control"}
							onClick={() => setControl((c) => !c)}
						>
							<MousePointerClickIcon />
						</Button>
						<Button
							size="icon-sm"
							variant="ghost"
							aria-label={paused ? "Turn on" : "Turn off"}
							title={paused ? "Turn on" : "Turn off"}
							onClick={paused ? turnOn : () => void pause()}
						>
							<PowerIcon />
						</Button>
						<Button
							size="icon-sm"
							variant="ghost"
							aria-label={expanded ? "Close full view" : "Open full view"}
							title={expanded ? "Close full view" : "Open full view"}
							onClick={() => setExpanded((e) => !e)}
						>
							{expanded ? <XIcon /> : <MaximizeIcon />}
						</Button>
					</div>
				</div>
				<div
					className={`relative overflow-hidden bg-muted/40 ${expanded ? "min-h-0 flex-1" : "mx-3 mb-3 aspect-[16/10] rounded-xl"}`}
				>
					{!paused &&
						Object.entries(views).map(([k, v]) => (
							<iframe
								key={srcOf(k, v.url)}
								src={srcOf(k, v.url)}
								title="Your computer, live"
								className={`absolute inset-0 size-full border-0 ${k === key && !noScreen ? "" : "invisible"}`}
								allow="clipboard-read; clipboard-write"
							/>
						))}
					{noScreen ? (
						<div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-muted-foreground">
							{pick} hasn't used the computer in this chat yet. Its screen shows
							here once it does.
						</div>
					) : paused ? (
						<div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-muted-foreground">
							Your computer is off. Nothing is billed; files are kept.
						</div>
					) : url ? null : error ? (
						<div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm">
							<p className="max-w-xs">{error}</p>
							<div className="flex gap-2">
								{error.includes("credits") && (
									<Button size="sm" onClick={() => openSettings("plan")}>
										See plans
									</Button>
								)}
								{/* After a top-up the stale error must not trap the user. */}
								<Button size="sm" variant="outline" onClick={turnOn}>
									Try again
								</Button>
							</div>
						</div>
					) : (
						<div
							role="status"
							className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground"
						>
							<LoaderCircleIcon className="size-4 animate-spin" aria-hidden />
							Starting your computer…
						</div>
					)}
				</div>
			</section>
			<div className="flex min-h-40 min-w-0 flex-1 flex-col gap-2.5 rounded-2xl border bg-card p-4 text-sm shadow-sm">
				<p className="font-semibold text-sm">Computer steps</p>
				<p className="text-muted-foreground text-xs">Activity</p>
				{steps.length === 0 ? (
					<p className="text-xs text-muted-foreground">
						No computer steps yet.
					</p>
				) : (
					// Fixed-height card: only the list scrolls, with a thin bar.
					<div className="-mr-2 min-h-0 overflow-x-hidden overflow-y-auto pr-2">
						{/* pb-1: a spinning icon's rotated box pokes past the end and toggled the scrollbar. */}
						<div className="ml-1 flex min-w-0 flex-col gap-2.5 border-border border-l border-dashed pb-1 pl-4 [&>*]:relative [&>*]:before:absolute [&>*]:before:top-2 [&>*]:before:-left-[19.5px] [&>*]:before:size-1.5 [&>*]:before:rounded-full [&>*]:before:bg-muted-foreground [&>[data-result=ok]]:before:bg-emerald-500 [&>[data-result=failed]]:before:bg-destructive">
							{steps.map((p) => (
								<div
									key={p.callId}
									data-result={
										p.state === "completed"
											? "ok"
											: p.state === "failed" || p.state === "rejected"
												? "failed"
												: undefined
									}
								>
									<ToolRow part={p} />
								</div>
							))}
						</div>
					</div>
				)}
			</div>
		</div>
	);
}

// shortcut: wraps after 24 h, add days if computers run that long.
function useUptime(startedAt: string | undefined) {
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		const id = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(id);
	}, []);
	if (!startedAt) return "";
	return new Date(Math.max(0, now - Date.parse(startedAt)))
		.toISOString()
		.slice(11, 19);
}
