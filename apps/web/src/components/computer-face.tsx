"use client";

import { defaultRef, parseRef } from "@repo/shared/avatar";
import type { EveToolPart } from "eve/react";
import { useEffect, useRef, useState } from "react";
import { usePetted } from "@/components/avatar-hooks";
import { FRONT } from "@/components/avatar-paint";
import { BotAvatar } from "@/components/bot-avatar";

// The agent peeks over its computer: asleep when off, its state while on.
export function ComputerFace({
	chatId,
	faceId,
	avatarRef,
	paused,
	url,
	busy,
	error,
	steps,
}: {
	chatId: string;
	faceId?: string;
	avatarRef?: string | null;
	paused: boolean;
	url?: string;
	busy: boolean;
	error: string;
	steps: EveToolPart[];
}) {
	const [petted, pet] = usePetted();
	// The face shows only the computer: booting, just started or finished, in use, waiting.
	const [cheer, setCheer] = useState(false);
	const was = useRef({ url: false, busy: false });
	useEffect(() => {
		const started = !!url && !was.current.url;
		const finished = !busy && was.current.busy;
		was.current = { url: !!url, busy };
		if (!started && !finished) return;
		setCheer(true);
		const t = setTimeout(() => setCheer(false), 6000);
		return () => {
			clearTimeout(t);
			setCheer(false);
		};
	}, [url, busy]);
	// A computer step waiting on an approval or a question (busy is true then too).
	const asking = steps.some((p) => p.interaction?.status === "open");
	const face = error
		? "blocked"
		: !paused && !url
			? "thinking"
			: asking
				? "waiting"
				: busy
					? "working"
					: cheer
						? "done"
						: "idle";
	// The halo behind the face mirrors the computer.
	// A faint light from behind the face, in the agent's own color; dimmer while it works,
	// so it reads as coming from the face. An error stays red.
	const halo = paused
		? "opacity-0"
		: error
			? "bg-destructive opacity-15"
			: !url || busy
				? "opacity-[0.06]"
				: "opacity-10";
	const haloColor = error
		? undefined
		: (parseRef(avatarRef) ?? parseRef(defaultRef(chatId ?? "")))?.color;
	return (
		<div className="relative mt-7 h-0" aria-hidden>
			{/* Behind the card (z-0 < its z-1), so the card's edge hides its bottom third. */}
			<span className="pointer-events-none absolute right-28 -bottom-7 z-0 flex items-end gap-1.5">
				<span className="pointer-events-auto relative">
					{/* A soft halo that breathes while the agent drives the computer. */}
					<span
						className={`absolute inset-1 rounded-full blur-lg transition-opacity duration-700 ${halo}`}
						style={{ backgroundColor: haloColor }}
					/>
					{paused && (
						<span className="absolute -top-3 -right-1 animate-bounce font-bold text-muted-foreground text-xs [animation-duration:2.4s]">
							z<span className="text-[9px]">z</span>
						</span>
					)}
					<span className="contents" {...pet}>
						<BotAvatar
							chatId={faceId ?? chatId}
							avatar={avatarRef}
							size={44}
							live={!paused}
							// Asleep: a still face with closed eyes.
							asleep={paused}
							// The computer's state; it looks at you, not the cursor.
							state={face}
							mood={petted || face === "done" ? "happy" : undefined}
							lookAt={FRONT}
						/>
					</span>
				</span>
			</span>
		</div>
	);
}
