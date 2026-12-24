import { useEffect, useRef, useState } from "react";
import type { VideoEnd } from "@/lib/live-video";
import { isOn } from "./computer-is-on";

// The live video stopped: the computer turned off (show it off, never wake it), or the line broke
// (open it again). Without a picture twice in a row, noVNC shows the screen instead.
export function useVideoEnd(off: () => void, reopen: () => void) {
	const [noVideo, setNoVideo] = useState(false);
	const misses = useRef(0);
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
	useEffect(() => () => clearTimeout(timer.current), []);
	const check = () => {
		clearTimeout(timer.current);
		timer.current = setTimeout(async () => {
			const on = await isOn();
			if (on) reopen();
			else if (on === false) off();
			else check(); // couldn't ask (offline): try again
		}, 2_000);
	};
	const videoEnded = (why: VideoEnd) => {
		misses.current = why === "lost" ? 0 : misses.current + 1;
		if (why === "unsupported" || misses.current > 1) setNoVideo(true);
		else check();
	};
	return { noVideo, videoEnded };
}
