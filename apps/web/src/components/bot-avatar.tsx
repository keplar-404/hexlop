"use client";

import type { AvatarState } from "open-bot-avatar";
import type { MountedAvatar } from "open-bot-avatar/dom";
import { useEffect, useRef, useState } from "react";
import { stillUrl, useAvatar } from "@/lib/avatar";
import { cn } from "@/lib/utils";
import { useCursorAway } from "./avatar-hooks";
import {
	dom,
	FRONT,
	type Look,
	materialStill,
	materials,
} from "./avatar-paint";

export function AvatarView({
	look,
	live = false,
	state = "idle",
	mood,
	lookAt,
	size = 20,
	className,
	label,
	asleep = false,
}: {
	look: Look;
	live?: boolean;
	state?: AvatarState;
	mood?: "happy";
	lookAt?: { x: number; y: number } | null;
	size?: number;
	className?: string;
	label?: string;
	/** Still, with closed eyes. */
	asleep?: boolean;
}) {
	const host = useRef<HTMLDivElement>(null);
	const mounted = useRef<MountedAvatar | null>(null);
	const latest = useRef({ look, state, mood, lookAt });
	latest.current = { look, state, mood, lookAt };

	useEffect(() => {
		if (!live || !host.current) return;
		let gone = false;
		const el = host.current;
		void dom().then(({ mountAvatar }) => {
			if (gone) return;
			const l = latest.current;
			mounted.current = mountAvatar(el, {
				definition: l.look.definition,
				color: l.look.color,
				state: l.state,
				mood: l.mood ?? "neutral",
				lookAt: l.lookAt ?? null,
				followPointer: true,
				label: label ?? "",
			});
		});
		return () => {
			gone = true;
			mounted.current?.destroy();
			mounted.current = null;
		};
	}, [live, label]);

	// Follow the cursor; when it leaves the window, look straight out instead of at the last edge.
	const away = useCursorAway();
	const gaze = lookAt !== undefined ? lookAt : away ? FRONT : null;

	useEffect(() => {
		mounted.current?.update({
			definition: look.definition,
			color: look.color,
			state,
			mood: mood ?? "neutral",
			lookAt: gaze,
		});
	}, [look.definition, look.color, state, mood, gaze]);

	useEffect(() => {
		if (!live) return;
		const m = look.material;
		if (m === "flat") return void mounted.current?.update({ material: "flat" });
		let gone = false;
		void materials[m]().then((material) => {
			if (!gone) mounted.current?.update({ material });
		});
		return () => {
			gone = true;
		};
	}, [live, look.material]);

	// A still fluffy or glass face: the flat frame until its painted frame is ready.
	const [paintedSrc, setPaintedSrc] = useState<{ key: string; url: string }>();
	const paintKey = `${look.definition.id}:${look.color}:${look.material}:${mood ?? ""}:${asleep}`;
	// biome-ignore lint/correctness/useExhaustiveDependencies: paintKey covers look and mood
	useEffect(() => {
		// Asleep shows the still even when live, so it is painted then too.
		if ((live && !asleep) || look.material === "flat") return;
		let gone = false;
		void materialStill(look, mood, asleep).then((url) => {
			if (url && !gone) setPaintedSrc({ key: paintKey, url });
		});
		return () => {
			gone = true;
		};
	}, [live, asleep, paintKey]);

	const box = { width: size, height: size };
	if (live && !asleep)
		return <div ref={host} style={box} className={cn("shrink-0", className)} />;
	return (
		// biome-ignore lint/performance/noImgElement: a data-URI SVG, no network
		<img
			src={
				paintedSrc?.key === paintKey
					? paintedSrc.url
					: stillUrl(look.definition, look.color, mood, asleep)
			}
			alt={label ?? ""}
			width={size}
			height={size}
			draggable={false}
			className={cn("shrink-0 select-none", className)}
		/>
	);
}

// One agent's face by chat id; `avatar` is the stored ref (null = the default for this id).
export function BotAvatar({
	chatId,
	avatar,
	...rest
}: { chatId: string; avatar?: string | null } & Omit<
	React.ComponentProps<typeof AvatarView>,
	"look"
>) {
	const look = useAvatar(avatar, chatId);
	if (!look)
		return <span style={{ width: rest.size ?? 20, height: rest.size ?? 20 }} />;
	return <AvatarView look={look} {...rest} />;
}
