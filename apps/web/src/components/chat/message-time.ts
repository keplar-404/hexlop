"use client";
import { useEffect, useRef, useState } from "react";
import type { Step } from "./split-turn";

export const RUNNING = new Set([
	"streaming",
	"requested",
	"approval",
	"running",
	"blocked",
]);

export const isRunning = (p: Step) =>
	p.type === "reasoning"
		? p.state === "streaming"
		: p.type === "tool"
			? RUNNING.has(p.state)
			: false;

// Hands the placeholder's start time to the real reply so the timer doesn't reset.
let pendingSince: number | undefined;

export function useElapsed(running: boolean, pending = false) {
	const start = useRef<number>(undefined);
	const [secs, setSecs] = useState(0);
	useEffect(() => {
		if (!running) return;
		if (pending) pendingSince = Date.now();
		start.current ??= pending ? pendingSince : (pendingSince ?? Date.now());
		if (!pending) pendingSince = undefined;
		const id = setInterval(
			() => setSecs((Date.now() - (start.current ?? 0)) / 1000),
			100,
		);
		return () => clearInterval(id);
	}, [running, pending]);
	return secs;
}

export const clock = (s: number) =>
	s < 60
		? `${s.toFixed(1)}s`
		: `${Math.floor(s / 60)}m ${(s % 60).toFixed(1)}s`;
