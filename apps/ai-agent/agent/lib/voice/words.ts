import { speechToText } from "@repo/shared/speech";
import { db } from "../db";

const LOST = "(not understood)";

// What was said, in text, for the notes (16 kHz sound as a wav file).
export const words = (userId: string, sound: Buffer, seconds: number) =>
	speechToText(db(), userId, sound, "wav", "Call · notes", seconds)
		.then((t) => t ?? LOST)
		.catch(() => LOST);
