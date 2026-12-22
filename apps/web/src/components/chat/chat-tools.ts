import type { EveMessage, EveToolPart } from "eve/react";
import { useEffect, useRef } from "react";
import { RUNNING } from "@/components/chat/message-time";
import { notifyChatsChanged } from "@/lib/api";
import { dropCachedChat, forgetChatCheck } from "@/lib/chat-cache";
import {
	setComputerBusy,
	setComputerSteps,
	setMemoryBusy,
} from "@/lib/chat-ui";

// Watches the turn's tool calls: memory and computer busy flags, the computer's steps,
// and agents made or deleted (the sidebar updates).
export function useToolWatch(
	messages: readonly EveMessage[],
	embedded?: boolean,
) {
	const madeAgents = useRef(new Set<string>());
	let savingMemory = false;
	let usingComputer = false;
	let usedComputer = false;
	let asking = false;
	const computerSteps: EveToolPart[] = [];
	for (const m of messages)
		for (const p of m.parts) {
			if (p.type !== "tool") continue;
			const computer =
				p.name.startsWith("computer_") ||
				// power_on/off_computer: the panel drops its stream on power-off, or it wakes the computer.
				p.name.endsWith("_computer") ||
				p.name === "browser" ||
				p.name === "app";
			if (computer) {
				usedComputer = true;
				computerSteps.push(p);
			}
			if (p.name === "create_agent" || p.name === "edit_agent") {
				const out = p.output as { id?: string; name?: string } | undefined;
				if (RUNNING.has(p.state)) madeAgents.current.add(p.callId);
				else if (out?.id && out.name && madeAgents.current.delete(p.callId))
					queueMicrotask(() =>
						notifyChatsChanged({
							id: out.id as string,
							title: out.name as string,
						}),
					);
			}
			if (p.name === "delete_agent") {
				const out = p.output as { deleted?: { id: string }[] } | undefined;
				if (RUNNING.has(p.state)) madeAgents.current.add(p.callId);
				else if (out?.deleted?.length && madeAgents.current.delete(p.callId)) {
					const gone = out.deleted.map((d) => d.id);
					queueMicrotask(() => {
						for (const id of gone) {
							void dropCachedChat(id);
							forgetChatCheck(id);
						}
						notifyChatsChanged();
					});
				}
			}
			if (!RUNNING.has(p.state)) continue;
			if (p.name.startsWith("profile__")) savingMemory = true;
			// Turning it off isn't using it: busy would wake the computer.
			if (computer && p.name !== "power_off_computer") usingComputer = true;
			if (p.name === "ask_question") asking = true;
		}
	if (asking && usedComputer) usingComputer = true;
	useEffect(() => {
		setMemoryBusy(savingMemory);
		return () => setMemoryBusy(false);
	}, [savingMemory]);
	useEffect(() => {
		setComputerBusy(usingComputer);
		return () => setComputerBusy(false);
	}, [usingComputer]);
	const stepsKey = computerSteps.map((p) => p.callId + p.state).join();
	// biome-ignore lint/correctness/useExhaustiveDependencies: stepsKey stands for computerSteps
	useEffect(() => {
		if (embedded) return;
		setComputerSteps(computerSteps);
		return () => setComputerSteps([]);
	}, [stepsKey]);
}
