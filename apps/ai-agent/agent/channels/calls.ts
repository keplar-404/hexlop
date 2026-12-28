import { defineChannel, WS } from "eve/channels";
import { callerOf } from "../lib/call/hello";
import { newCall } from "../lib/call/live";

type Call = ReturnType<typeof newCall>;

// Who is on a call now: a second one, e.g. in another tab, ends the first.
// ponytail: per server copy; with more than one, two calls of a user could overlap.
const onCall = new Map<string, Call>();

const HELLO_MS = 10_000;
// A tenth of a second is 3200 bytes; no browser of ours sends more at once.
const MAX_FRAME = 32_000;

// The website's call button: a browser talks with one of its user's agents, sound both ways.
export default defineChannel({
	routes: [
		WS("/eve/v1/call", (_req, ops) => {
			let state: "new" | "opening" | "closed" = "new";
			let call: Call | undefined;
			let late: ReturnType<typeof setTimeout>;
			return {
				open(peer) {
					late = setTimeout(() => {
						if (state === "new") peer.close(1008, "Nobody signed in");
					}, HELLO_MS);
				},
				async message(peer, frame) {
					if (call) {
						const pcm = Buffer.from(frame.uint8Array());
						if (pcm.length <= MAX_FRAME) call.hear(pcm);
						return;
					}
					if (state !== "new") return;
					state = "opening";
					const caller = await callerOf(frame.text()).catch(() => null);
					// It may have hung up while we looked.
					if ((state as string) === "closed") return;
					if (!caller) return void peer.close(1008, "Refused");
					onCall.get(caller.userId)?.stop();
					const send = (data: string | Buffer) => {
						if ((state as string) !== "closed") peer.send(data);
					};
					const mine = newCall(ops, caller, {
						sound: send,
						tell: (event) => send(JSON.stringify(event)),
					});
					call = mine;
					onCall.set(caller.userId, mine);
					void mine.over.finally(() => {
						if (onCall.get(caller.userId) === mine)
							onCall.delete(caller.userId);
						peer.close(1000);
					});
				},
				close() {
					state = "closed";
					clearTimeout(late);
					call?.stop();
				},
			};
		}),
	],
});
