import type { VoiceLine } from "../voice/line";
import { wholeSamples } from "../voice/pieces";
import { resample } from "./sound";

// The mouth: what a talk says, as MeetStream's commands. Google Meet plays everything as 48 kHz.
export function meetingLine(send: (command: object) => void): VoiceLine {
	const samples = wholeSamples();
	let hushed = false;
	return {
		speaking: samples.speaking,
		say(piece) {
			const pcm = samples.add(piece);
			// Zoom and Teams stay silent after an interrupt until told otherwise.
			if (hushed) send({ command: "resume_audio", resume_id: "next" });
			hushed = false;
			send({
				command: "sendaudio",
				audiochunk: resample(pcm, 24_000, 48_000).toString("base64"),
				sample_rate: 48_000,
				encoding: "pcm16",
				channels: 1,
				endianness: "little",
			});
		},
		hush() {
			samples.clear();
			hushed = true;
			send({ command: "interrupt", action: "clear_audio_queue" });
		},
		close() {},
	};
}
