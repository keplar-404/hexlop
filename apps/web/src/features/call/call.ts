import { toast } from "sonner";
import { refreshUsage } from "@/features/credits/usage";
import { getToken } from "@/lib/auth-client";
import { type CallSound, openSound } from "./sound";
import { addLine, changeCall, currentCall, setCall } from "./store";

// What the agent's server sends beside its voice (apps/ai-agent/agent/lib/call/live.ts).
type FromServer =
	| { type: "ready"; name: string }
	| { type: "thinking" }
	| { type: "hush" }
	| { type: "line"; at: number; who: "them" | "you"; text: string }
	| { type: "end"; why?: string };

let hangUpNow: (why?: string) => void = () => {};
export const hangUp = () => hangUpNow();

export function toggleMute() {
	const call = currentCall();
	if (!call) return;
	call.sound?.mute(!call.muted);
	changeCall({ muted: !call.muted });
}

const pick = (key: string) => {
	try {
		return localStorage.getItem(key) ?? undefined;
	} catch {}
};

export async function startCall(chatId: string) {
	setCall({
		chatId,
		state: "connecting",
		muted: false,
		small: false,
		lines: [],
	});
	let over = false;
	let ws: WebSocket | undefined;
	let sound: CallSound | undefined;
	const end = (why?: string) => {
		if (over) return;
		over = true;
		ws?.close();
		sound?.close();
		refreshUsage();
		const startedAt = currentCall()?.startedAt;
		changeCall({
			state: "ended",
			sound: undefined,
			why,
			small: false,
			lasted: startedAt && (Date.now() - startedAt) / 1000,
		});
	};
	hangUpNow = end;

	try {
		sound = await openSound((pcm) => {
			if (ws?.readyState === WebSocket.OPEN && !currentCall()?.muted)
				ws.send(pcm);
		});
	} catch {
		if (over) return;
		over = true;
		setCall(undefined);
		return void toast.error("Allow the microphone to call your agent.");
	}
	const token = await getToken();
	// Hung up while the browser asked for the microphone.
	if (over) return sound.close();
	const mine = sound;
	changeCall({ sound });
	mine.mute(!!currentCall()?.muted);

	ws = new WebSocket(`${location.origin.replace(/^http/, "ws")}/eve/v1/call`);
	ws.binaryType = "arraybuffer";
	ws.onopen = () =>
		ws?.send(
			JSON.stringify({
				token,
				chatId,
				timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
				mode: pick("hexlop.mode"),
				model: pick("hexlop.model"),
			}),
		);
	ws.onmessage = ({ data }) => {
		if (over) return;
		if (typeof data !== "string") {
			if (currentCall()?.state !== "speaking")
				changeCall({ state: "speaking" });
			return mine.play(data, () => {
				if (!over && currentCall()?.state === "speaking")
					changeCall({ state: "listening" });
			});
		}
		const event = JSON.parse(data) as FromServer;
		if (event.type === "ready")
			changeCall({
				name: event.name,
				state: "listening",
				startedAt: currentCall()?.startedAt ?? Date.now(),
			});
		if (event.type === "thinking") changeCall({ state: "thinking" });
		if (event.type === "hush") mine.hush();
		if (event.type === "line") addLine(event);
		if (event.type === "end") end(event.why);
	};
	ws.onclose = (e) =>
		end(
			e.code === 1008
				? "The call was refused. Wait a minute and try again."
				: "The connection was lost.",
		);
}
