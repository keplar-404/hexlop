import { linesOf, meeting, meetingById } from "@repo/shared/meetings";
import { overLimit } from "@repo/shared/rate-limit";
import { eq } from "drizzle-orm";
import { defineChannel, POST, WS } from "eve/channels";
import { db } from "../lib/db";
import { idOfKey } from "../lib/meeting/api";
import { endMeeting } from "../lib/meeting/bill";
import { chatOf, endOf, fromControl } from "../lib/meeting/events";
import { newListener } from "../lib/meeting/listen";
import { newLive } from "../lib/meeting/live";
import { sendNotes } from "../lib/meeting/owner";
import { dropSay } from "../lib/meeting/say";
import { readCapped } from "../lib/read-capped";

type Live = ReturnType<typeof newLive | typeof newListener>;

// The meetings this server is talking in. MeetStream opens both sockets to the same address.
const live = new Map<string, Live>();

const refuse = {
	upgrade: () => new Response(null, { status: 401 }),
};

// What MeetStream connects to for a meeting (addresses: lib/meeting/join.ts).
export default defineChannel({
	routes: [
		WS("/eve/v1/meeting/:key/audio", (_req, { params }) => {
			const id = idOfKey(params.key);
			if (!id) return refuse;
			return {
				message: (_peer, frame) =>
					live.get(id)?.hear(Buffer.from(frame.uint8Array())),
			};
		}),
		WS("/eve/v1/meeting/:key/control", (_req, { params, ...ops }) => {
			const id = idOfKey(params.key);
			if (!id) return refuse;
			let mine: Live | undefined;
			// Often told before the talk starts.
			let people = 0;
			let state: "waiting" | "started" | "closed" = "waiting";
			const begin = async (send: (command: object) => void) => {
				if (state !== "waiting") return;
				state = "started";
				const m = await meetingById(db(), id);
				const before = await linesOf(db(), id);
				// It may have closed while we read.
				if (!m || m.endedAt || (state as string) === "closed") return;
				live.get(id)?.stop();
				mine = m.speaks ? newLive(ops, m, before, send) : newListener(m);
				mine.people(people);
				live.set(id, mine);
				await db()
					.update(meeting)
					.set({ joinedAt: m.joinedAt ?? new Date() })
					.where(eq(meeting.id, id));
			};
			const to = (peer: { send: (text: string) => unknown }) => (c: object) =>
				void peer.send(JSON.stringify(c));
			return {
				// Back after its line dropped or our server restarted: it doesn't say "ready" again (real
				// call, 2026-12-28), and the talk goes on from what was written down.
				async open(peer) {
					if ((await meetingById(db(), id))?.joinedAt) await begin(to(peer));
				},
				async message(peer, frame) {
					const event = fromControl(frame.text());
					people = event?.people ?? people;
					mine?.people(people);
					if (event?.ready) await begin(to(peer));
				},
				close() {
					state = "closed";
					mine?.stop();
					if (live.get(id) === mine) live.delete(id);
				},
			};
		}),
		// Answered after the work, so what failed is sent again (the last event is).
		POST("/eve/v1/meeting/:key/event", async (request, { params, ...ops }) => {
			const id = idOfKey(params.key);
			if (!id) return new Response(null, { status: 401 });
			const body = (await readCapped(request, 256 * 1024))?.toString();
			if (!body) return new Response(null, { status: 413 });
			const chat = chatOf(body);
			// The owner pays for each answer, and anyone in the call can write.
			if (chat && !(await overLimit(db(), `meeting:${id}`, 120, 3_600_000)))
				void live.get(id)?.chat(chat.from, chat.text);
			const end = endOf(body);
			const m = end ? await meetingById(db(), id) : undefined;
			if (!end || !m || m.endedAt) return Response.json({ ok: true });
			// Notes first: they have their own key, so a second try after a failed close sends nothing twice.
			// One that broke off in the middle still has notes, and its time cost us.
			// Called off before it got in: this can come before leave.ts closes the row, and there is nothing to tell.
			if (m.joinedAt || end.failed)
				await sendNotes(ops, m, m.joinedAt ? null : end.failed);
			await endMeeting(m, end.free && !m.joinedAt);
			// Last: a second try at saying it is refused only once the meeting is closed.
			await dropSay(ops, m).catch((e) =>
				console.error(`meeting ${id}: say not dropped`, e),
			);
			return Response.json({ ok: true });
		}),
	],
});
