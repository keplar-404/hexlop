import { videoUnits } from "./video-units";

// H.264 baseline, level 4.2: 1280×800 at 60 a second. Decoded in software where the
// browser can: Intel graphics kept up with only 11-44 a second (2026-12-24), software with all 60.
const H264 = { codec: "avc1.42C02A", optimizeForLatency: true } as const;
const SOFTWARE = { ...H264, hardwareAcceleration: "prefer-software" } as const;
// Two seconds of pictures waiting: this device can't keep up, and the view would fall ever further behind.
const TOO_FAR = 120;

export type VideoEnd = "unsupported" | "no picture" | "lost";

// Plays a screen's live video on a canvas until the returned function is called.
export function playLive(
	url: string,
	canvas: HTMLCanvasElement,
	onLive: () => void,
	onEnd: (why: VideoEnd) => void,
) {
	const paint = canvas.getContext("2d");
	if (!("VideoDecoder" in window) || !paint) {
		onEnd("unsupported");
		return () => {};
	}
	let live = false;
	let over = false;
	const stop = () => {
		over = true;
		ws?.close();
		if (decoder.state !== "closed") decoder.close();
	};
	const end = (why: VideoEnd) => {
		if (over) return;
		stop();
		onEnd(why);
	};
	const decoder = new VideoDecoder({
		output: (frame) => {
			if (canvas.width !== frame.displayWidth)
				canvas.width = frame.displayWidth;
			if (canvas.height !== frame.displayHeight)
				canvas.height = frame.displayHeight;
			paint.drawImage(frame, 0, 0);
			frame.close();
			if (live) return;
			live = true;
			onLive();
		},
		error: () => end("unsupported"),
	});
	let started = false;
	let n = 0;
	const push = videoUnits((data, key) => {
		started = started || key;
		if (over || !started) return;
		if (decoder.decodeQueueSize > TOO_FAR) return end("unsupported");
		decoder.decode(
			new EncodedVideoChunk({
				type: key ? "key" : "delta",
				timestamp: n++ * 16_667,
				data,
			}),
		);
	});
	let ws: WebSocket | undefined;
	void VideoDecoder.isConfigSupported(SOFTWARE).then(({ supported }) => {
		if (over) return;
		decoder.configure(supported ? SOFTWARE : H264);
		ws = new WebSocket(url, ["binary"]);
		ws.binaryType = "arraybuffer";
		ws.onmessage = (e) => push(new Uint8Array(e.data as ArrayBuffer));
		ws.onclose = () => end(live ? "lost" : "no picture");
	});
	return stop;
}
