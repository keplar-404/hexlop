import type { EveToolPart } from "eve/react";
import { useEffect, useRef } from "react";
import { RUNNING } from "@/components/chat/message-time";

// The agent is turning it off: drop the stream first, like the power button,
// or the open stream wakes the computer back up.
export function usePowerOffWatch(
	steps: EveToolPart[],
	off: () => void,
	turnOn: () => void,
) {
	const offing = useRef(new Set<string>());
	const turningOff = steps.some(
		(p) => p.name === "power_off_computer" && RUNNING.has(p.state),
	);
	for (const p of steps)
		if (p.name === "power_off_computer" && RUNNING.has(p.state))
			offing.current.add(p.callId);
	// biome-ignore lint/correctness/useExhaustiveDependencies: off only sets state
	useEffect(() => {
		if (!turningOff) return;
		off();
	}, [turningOff]);
	// It failed: the computer is still on, so show it again.
	const failedKey = steps
		.filter(
			(p) =>
				offing.current.has(p.callId) &&
				!RUNNING.has(p.state) &&
				!(p.output as { paused?: boolean } | undefined)?.paused,
		)
		.map((p) => p.callId)
		.join();
	// biome-ignore lint/correctness/useExhaustiveDependencies: failedKey is the trigger
	useEffect(() => {
		if (!failedKey) return;
		for (const id of failedKey.split(",")) offing.current.delete(id);
		turnOn();
	}, [failedKey]);
	return turningOff;
}
