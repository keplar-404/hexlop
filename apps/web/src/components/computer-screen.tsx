"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { playLive, type VideoEnd } from "@/lib/live-video";

// One screen of the computer: its live video, and under it noVNC, which takes the mouse and keys while
// the user drives. Without video (an old browser), noVNC shows the picture too.
export function ComputerScreen({
	url,
	video,
	shown,
	control,
	onEnd,
}: {
	url: string;
	video?: string;
	shown: boolean;
	control: boolean;
	onEnd: (why: VideoEnd) => void;
}) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const [live, setLive] = useState(false);
	const ended = useEffectEvent((why: VideoEnd) => {
		setLive(false);
		onEnd(why);
	});
	// A hidden screen keeps its last picture but stops streaming.
	useEffect(() => {
		if (!video || !shown || !canvas.current) return;
		return playLive(video, canvas.current, () => setLive(true), ended);
	}, [video, shown]);
	const drives = shown && control;
	// Under the video its picture isn't seen: the lowest quality leaves the line to the video.
	const src = `${url}${drives ? "" : "&view_only=true"}${video ? "&quality=0" : ""}`;
	return (
		<div className={`absolute inset-0 ${shown ? "" : "invisible"}`}>
			{(drives || !video) && (
				<iframe
					key={src}
					src={src}
					title="Your computer, live"
					className="absolute inset-0 size-full border-0"
					allow="clipboard-read; clipboard-write"
				/>
			)}
			{video && (
				<canvas
					ref={canvas}
					role="img"
					aria-label="Your computer, live"
					className={`pointer-events-none absolute inset-0 size-full object-contain ${live ? "" : "opacity-0"}`}
				/>
			)}
		</div>
	);
}
