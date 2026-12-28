const VOICE_RATE = 24_000;

export type CallSound = Awaited<ReturnType<typeof openSound>>;

// The call's microphone and loudspeaker. Asks for the microphone; throws when it isn't allowed.
export async function openSound(onPiece: (pcm: ArrayBuffer) => void) {
	// First, while the click still counts: a browser keeps sound off without one.
	const ctx = new AudioContext();
	let stream: MediaStream | undefined;
	try {
		stream = await navigator.mediaDevices.getUserMedia({
			// Without echo cancellation the agent would hear itself and stop talking.
			audio: {
				echoCancellation: true,
				noiseSuppression: true,
				autoGainControl: true,
			},
		});
		await ctx.audioWorklet.addModule("/call-mic.js");
		await ctx.resume();
	} catch (e) {
		for (const t of stream?.getTracks() ?? []) t.stop();
		void ctx.close();
		throw e;
	}
	const mic = ctx.createMediaStreamSource(stream);
	const worklet = new AudioWorkletNode(ctx, "call-mic", {
		numberOfOutputs: 0,
	});
	worklet.port.onmessage = (e) => onPiece(e.data);
	const analyser = () => {
		const node = ctx.createAnalyser();
		node.fftSize = 128;
		node.smoothingTimeConstant = 0.75;
		return node;
	};
	const me = analyser();
	const agent = analyser();
	mic.connect(worklet);
	mic.connect(me);
	agent.connect(ctx.destination);

	const playing = new Set<AudioBufferSourceNode>();
	let next = 0;
	const tracks = stream.getAudioTracks();
	return {
		me,
		agent,
		// Pieces come faster than they are said: each starts where the one before ends.
		play(pcm: ArrayBuffer, onQuiet: () => void) {
			const samples = new Int16Array(pcm);
			if (!samples.length) return;
			const buffer = ctx.createBuffer(1, samples.length, VOICE_RATE);
			const out = buffer.getChannelData(0);
			for (let i = 0; i < samples.length; i++) out[i] = samples[i] / 32768;
			const node = ctx.createBufferSource();
			node.buffer = buffer;
			node.connect(agent);
			next = Math.max(next, ctx.currentTime + 0.04);
			node.start(next);
			next += buffer.duration;
			playing.add(node);
			node.onended = () => {
				playing.delete(node);
				if (!playing.size) onQuiet();
			};
		},
		hush() {
			for (const node of playing) node.stop();
			next = 0;
		},
		mute(on: boolean) {
			for (const t of tracks) t.enabled = !on;
		},
		close() {
			for (const t of tracks) t.stop();
			void ctx.close();
		},
	};
}
