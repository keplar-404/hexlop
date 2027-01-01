import { VOICE } from "./aloud";
import { TOOLS } from "./speak-model";

// Hears and speaks at the same time over one open line (OpenRouter's realtime API, alpha). Measured
// 2026-12-28 with the same recordings: the answer starts 1.1 to 1.2 s after the last word.
// Gemini 3.8 Live was as fast at twice the price, Live Duplex 1 at four times;
// gpt-realtime-2.1-mini took 2.3 s and more, and refused to hand over work.
const URL = "wss://openrouter.ai/api/alpha/realtime?model=google/gemini-live-1";
const OPEN_MS = 8000;

export type LiveEvent = {
	type: string;
	delta?: string;
	transcript?: string;
	name?: string;
	arguments?: string;
	call_id?: string;
	cost_dollars?: number;
	response?: { status?: string };
	error?: { code?: string; message?: string };
};

// Why the talk can't go on over this line, though it is still open. Asking for an answer while one is on
// its way is refused too, but harmless.
export function brokenBy(e: LiveEvent) {
	if (e.type === "error" && !e.error?.code?.includes("active_response"))
		return e.error?.message ?? "unknown error";
	if (e.type === "response.done" && e.response?.status === "failed")
		return "the answer failed";
}

// A key of its own: realtime is refused in a workspace with a content filter. That workspace must also
// forbid training on data (NO_TRAINING can't be sent here).
export const liveReady = () => !!process.env.OPENROUTER_REALTIME_KEY;

export async function openLive(
	signal?: AbortSignal,
	key = process.env.OPENROUTER_REALTIME_KEY,
) {
	// The headers are an addition of the server runtimes, unknown to the browser's types.
	const options = {
		headers: { authorization: `Bearer ${key}` },
	};
	const ws = new WebSocket(URL, options as unknown as string[]);
	await new Promise<void>((done, fail) => {
		const stop = (why: string) => () => {
			ws.close();
			fail(new Error(`The live voice didn't open: ${why}`));
		};
		const timer = setTimeout(stop("no answer"), OPEN_MS);
		signal?.addEventListener("abort", stop("hung up"), { once: true });
		ws.onopen = () => {
			clearTimeout(timer);
			done();
		};
		// An error is always followed by a close, which says why.
		ws.onclose = (e) => {
			clearTimeout(timer);
			stop(`refused, ${e.code} ${e.reason}`)();
		};
	});
	const send = (event: object) => {
		if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(event));
	};
	return {
		send,
		// Once, before anything else: this model takes no second one.
		start: (instructions: string) =>
			send({
				type: "session.update",
				session: {
					type: "realtime",
					instructions,
					tools: TOOLS.map((t) => ({ type: "function", ...t.function })),
					tool_choice: "auto",
					audio: {
						input: {
							format: { type: "audio/pcm", rate: 16_000 },
							transcription: {},
						},
						// The same person when the other voice takes over.
						output: {
							format: { type: "audio/pcm", rate: 24_000 },
							voice: VOICE.voice,
						},
					},
				},
			}),
		on(event: (e: LiveEvent) => void, closed: (why: string) => void) {
			ws.onmessage = ({ data }) => event(JSON.parse(String(data)));
			ws.onerror = null;
			ws.onclose = (e) => closed(`${e.code} ${e.reason}`);
		},
		close() {
			ws.onclose = null;
			ws.close();
		},
	};
}
