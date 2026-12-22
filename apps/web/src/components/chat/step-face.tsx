"use client";

import { useContext } from "react";
import { usePetted } from "@/components/avatar-hooks";
import { BotAvatar } from "@/components/bot-avatar";
import { ChatFace, useChatAvatarRef } from "@/lib/avatar";
import type { Step } from "./split-turn";

// The agent itself shows what it's doing: live only while the turn runs or waits.
export function StepFace({
	state,
}: {
	state: "idle" | "thinking" | "working" | "waiting" | "blocked" | "done";
}) {
	const chatId = useContext(ChatFace);
	const avatar = useChatAvatarRef(chatId);
	const [petted, pet] = usePetted();
	// Always live: it acts out the turn's state, looking straight out (it doesn't follow the cursor).
	// ponytail: one live face per turn; the shared loop pauses off-screen ones.
	return (
		<span className="contents" {...pet}>
			<BotAvatar
				chatId={chatId ?? "new"}
				avatar={avatar}
				size={44}
				live
				lookAt={LOOK_AHEAD}
				state={state}
				mood={petted || state === "done" ? "happy" : undefined}
			/>
		</span>
	);
}

const LOOK_AHEAD = { x: 0, y: 0 };

// What the face acts out: the last step decides while the turn runs.
export function faceState(
	steps: Step[],
	running: boolean,
	waiting: boolean,
	justDone: boolean,
	failed: boolean,
	answered: boolean,
) {
	if (waiting) return "waiting";
	// The turn itself errored (e.g. the model was rate-limited): never the happy face.
	if (failed && !running) return "blocked";
	const tools = steps.filter((p) => p.type === "tool");
	if (running) {
		const last = steps.filter((p) => p.type !== "text").at(-1);
		return last?.type === "tool" &&
			!("output" in last && last.output) &&
			!last.error
			? "working"
			: "thinking";
	}
	// A failed step the agent recovered from isn't a failed turn.
	if (!answered && tools.some((p) => p.error)) return "blocked";
	return justDone ? "done" : "idle";
}
