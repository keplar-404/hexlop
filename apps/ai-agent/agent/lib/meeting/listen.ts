import { type Meeting, meetingLine } from "@repo/shared/meetings";
import { db } from "../db";
import { newEars, wav } from "../voice/ears";
import { evenPieces } from "../voice/pieces";
import { words } from "../voice/words";
import { pieceOf } from "./sound";

export const writeDown = (
	meetingId: string,
	who: "them" | "you",
	text: string,
	at: Date,
) => db().insert(meetingLine).values({ meetingId, who, text, at });

// A meeting where the agent only takes notes. It has no way to speak, so nothing said there can
// make it. It leaves by itself when all are gone or its time is up (join.ts).
export function newListener(m: Meeting) {
	let speaker = "Someone";
	const save = async (who: string, text: string | Promise<string>) => {
		const at = new Date();
		await writeDown(m.id, "them", `${who}: ${await text}`, at);
	};
	const failed = (e: unknown) =>
		console.error(`meeting ${m.id}: line not saved`, e);
	const ears = newEars();
	const pieces = evenPieces((pcm) => {
		const { said } = ears(pcm);
		if (!said) return;
		// 0 seconds to pay: the bot's own price covers an hour's words ($0.012), and our smallest
		// charge for each sentence would come to many times that.
		const text = words(m.userId, wav(said), 0);
		void save(speaker, text).catch(failed);
	});
	return {
		hear(data: Buffer) {
			const piece = pieceOf(data);
			if (!piece) return;
			speaker = piece.speaker || speaker;
			pieces.add(piece.pcm);
		},
		chat(from: string, text: string) {
			// Zoom sends the bot its own messages too.
			if (from !== m.name) void save(`${from} (chat)`, text).catch(failed);
		},
		people(_count: number) {},
		stop: pieces.close,
	};
}
