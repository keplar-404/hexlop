"use client";
import { useEffect, useState } from "react";
import type { Call } from "./store";

export const clock = (seconds: number) =>
	`${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, "0")}`;

export function CallTime({ since }: { since: number }) {
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(timer);
	}, []);
	return (
		<span className="tabular-nums">
			{clock(Math.max(0, now - since) / 1000)}
		</span>
	);
}

const WORDS = {
	connecting: "Connecting…",
	listening: "Listening",
	thinking: "Thinking…",
	speaking: "Speaking",
	ended: "Call ended",
};
export const statusOf = ({ state, muted }: Call) =>
	muted && state === "listening" ? "You are muted" : WORDS[state];
