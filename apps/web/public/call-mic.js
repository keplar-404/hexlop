// Runs beside the page: turns the microphone into the pieces the call's server hears
// (16 kHz, 16 bit, mono, 0.1 s each). Every sample is the average of those it stands for.
class CallMic extends AudioWorkletProcessor {
	piece = new Int16Array(1600);
	filled = 0;
	sum = 0;
	count = 0;
	// How far we are between two samples of the slower sound.
	at = 0;

	process([input]) {
		const channel = input[0];
		if (!channel) return true;
		const step = 16000 / sampleRate;
		for (const sample of channel) {
			this.sum += sample;
			this.count++;
			this.at += step;
			if (this.at < 1) continue;
			this.at -= 1;
			const level = Math.max(-1, Math.min(1, this.sum / this.count));
			this.piece[this.filled++] = level * 32767;
			this.sum = 0;
			this.count = 0;
			if (this.filled < this.piece.length) continue;
			this.port.postMessage(this.piece.buffer, [this.piece.buffer]);
			this.piece = new Int16Array(1600);
			this.filled = 0;
		}
		return true;
	}
}
registerProcessor("call-mic", CallMic);
