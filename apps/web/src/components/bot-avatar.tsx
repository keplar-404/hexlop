"use client";

import type { AvatarDefinition } from "@repo/shared/avatar";
import type { AvatarState } from "open-bot-avatar";
import type { MountedAvatar } from "open-bot-avatar/dom";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { stillUrl, useAvatar, useChatAvatarRef } from "@/lib/avatar";
import { cn } from "@/lib/utils";

type Look = {
	definition: AvatarDefinition;
	color: string;
	material: "flat" | "fluffy" | "glass";
};

// Loaded on first live avatar; fluffy and glass only when one uses them.
const dom = () => import("open-bot-avatar/dom");
const materials = {
	fluffy: () =>
		import("open-bot-avatar/materials/fluffy").then((m) => m.fluffy),
	glass: () => import("open-bot-avatar/materials/glass").then((m) => m.glass),
};

const FRONT = { x: 0, y: 0 };

// Fluffy and glass paint on a canvas, not SVG: lists get one painted frame per face as an image,
// so no list row keeps a WebGL canvas open. Cached by shape, color, material, mood and sleep.
async function paint(look: Look, mood: "happy" | undefined, eyeColor?: string) {
	// The library paints on animation frames, which a background tab doesn't run: wait until shown.
	if (document.hidden)
		await new Promise<void>((r) => {
			const shown = () => {
				if (document.hidden) return;
				document.removeEventListener("visibilitychange", shown);
				r();
			};
			document.addEventListener("visibilitychange", shown);
		});
	const [{ mountAvatar }, material] = await Promise.all([
		dom(),
		materials[look.material as "fluffy" | "glass"](),
	]);
	const el = document.createElement("div");
	el.style.cssText =
		"position:fixed;left:-9999px;top:0;width:96px;height:96px;pointer-events:none";
	document.body.append(el);
	const m = mountAvatar(el, {
		definition: look.definition,
		color: look.color,
		material,
		still: true,
		mood: mood ?? "neutral",
		lookAt: FRONT,
		...(eyeColor ? { eyeColor } : {}),
	});
	try {
		// The canvas is painted after a frame or two; copy it before the mount is destroyed.
		for (let i = 0; i < 20; i++) {
			await new Promise((r) => requestAnimationFrame(r));
			const c = el.querySelector("canvas");
			if (c?.width && i >= 2) {
				const copy = document.createElement("canvas");
				copy.width = c.width;
				copy.height = c.height;
				copy.getContext("2d")?.drawImage(c, 0, 0);
				return copy;
			}
		}
		return null;
	} finally {
		m.destroy();
		el.remove();
	}
}

// Asleep: paint with and without visible eyes (eyes in the body color); the pixels that differ
// are the eyes, so draw a short closed line at the bottom of each, like the flat still.
function closeEyesOn(open: HTMLCanvasElement, shut: HTMLCanvasElement) {
	const w = open.width;
	const h = open.height;
	const ctx = shut.getContext("2d");
	const a = open.getContext("2d")?.getImageData(0, 0, w, h).data;
	const b = ctx?.getImageData(0, 0, w, h).data;
	if (!ctx || !a || !b || shut.width !== w || shut.height !== h) return;
	const pts: [number, number][] = [];
	for (let i = 0; i < a.length; i += 4) {
		const d =
			Math.abs(a[i] - b[i]) +
			Math.abs(a[i + 1] - b[i + 1]) +
			Math.abs(a[i + 2] - b[i + 2]);
		if (d > 90) pts.push([(i / 4) % w, Math.floor(i / 4 / w)]);
	}
	if (pts.length < 4) return;
	const mid =
		(Math.min(...pts.map((p) => p[0])) + Math.max(...pts.map((p) => p[0]))) / 2;
	for (const side of [
		pts.filter((p) => p[0] < mid),
		pts.filter((p) => p[0] >= mid),
	]) {
		if (!side.length) continue;
		const xs = side.map((p) => p[0]);
		const ys = side.map((p) => p[1]);
		const x0 = Math.min(...xs);
		const y0 = Math.min(...ys);
		const ew = Math.max(...xs) - x0 + 1;
		const eh = Math.max(...ys) - y0 + 1;
		const lh = Math.max(2, eh * 0.24);
		// Cover the eye's socket with the fur just above it, then draw the closed line.
		const px = ctx.getImageData(
			Math.round(x0 + ew / 2),
			Math.max(0, y0 - 3),
			1,
			1,
		).data;
		ctx.fillStyle = `rgb(${px[0]} ${px[1]} ${px[2]})`;
		ctx.beginPath();
		ctx.ellipse(
			x0 + ew / 2,
			y0 + eh / 2,
			ew / 2 + 2,
			eh / 2 + 2,
			0,
			0,
			Math.PI * 2,
		);
		ctx.fill();
		ctx.fillStyle = "#151515";
		ctx.beginPath();
		ctx.roundRect(x0, y0 + eh * 0.62, ew, lh, lh / 2);
		ctx.fill();
	}
}

const painted = new Map<string, Promise<string | null>>();
function materialStill(look: Look, mood?: "happy", asleep = false) {
	const key = `${look.definition.id}:${look.definition.body.path.length}:${look.color}:${look.material}:${mood ?? ""}:${asleep}`;
	let p = painted.get(key);
	if (!p) {
		p = (async () => {
			try {
				if (!asleep)
					return (await paint(look, mood))?.toDataURL("image/png") ?? null;
				const open = await paint(look, undefined);
				const shut = await paint(look, undefined, look.color);
				if (!open || !shut) return null;
				closeEyesOn(open, shut);
				return shut.toDataURL("image/png");
			} catch {
				return null;
			}
		})();
		painted.set(key, p);
		// A failed paint is not kept: the next render tries again.
		void p.then((url) => {
			if (!url) painted.delete(key);
		});
	}
	return p;
}

// One listener for every face: is the cursor outside this window?
let cursorAway = true;
const awayListeners = new Set<() => void>();
if (typeof window !== "undefined") {
	const set = (v: boolean) => {
		if (cursorAway === v) return;
		cursorAway = v;
		for (const f of awayListeners) f();
	};
	document.addEventListener("pointermove", () => set(false), { passive: true });
	document.documentElement.addEventListener("pointerleave", () => set(true));
	window.addEventListener("blur", () => set(true));
}
const useCursorAway = () =>
	useSyncExternalStore(
		(f) => {
			awayListeners.add(f);
			return () => awayListeners.delete(f);
		},
		() => cursorAway,
		() => true,
	);

// A click makes a face happy for a moment: spread the handlers on a wrapper.
export function usePetted() {
	const [petted, setPetted] = useState(false);
	useEffect(() => {
		if (!petted) return;
		const t = setTimeout(() => setPetted(false), 2000);
		return () => clearTimeout(t);
	}, [petted]);
	return [petted, { onPointerDown: () => setPetted(true) }] as const;
}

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

function Member({ id, size }: { id: string; size: number }) {
	return <BotAvatar chatId={id} avatar={useChatAvatarRef(id)} size={size} />;
}

// The Admin's crown: gold, three points with round tips.
export function Crown({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 24 16"
			className={`k4-crown ${className ?? ""}`}
			aria-hidden
		>
			<defs>
				<linearGradient id="k4-crown" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#ffd75e" />
					<stop offset="1" stopColor="#f5a524" />
				</linearGradient>
			</defs>
			<path
				d="M2.5 5.5 7 9.5 12 2.5l5 7 4.5-4L20 14H4z"
				fill="url(#k4-crown)"
				stroke="#c9801a"
				strokeWidth="0.8"
				strokeLinejoin="round"
			/>
			<circle cx="2.5" cy="5" r="1.6" fill="#ffd75e" />
			<circle cx="12" cy="2" r="1.6" fill="#ffd75e" />
			<circle cx="21.5" cy="5" r="1.6" fill="#ffd75e" />
			<rect x="4" y="12.6" width="16" height="2.4" rx="1" fill="#e8951f" />
		</svg>
	);
}

// A group's face: up to three member faces side by side, each later one in front, like stacked coins.
// The outline is the background color (--stack-bg), so overlapping faces never blend into one shape.
export function GroupStack({
	members,
	size = 30,
}: {
	members: string[];
	size?: number;
}) {
	const shown = members.slice(0, 3);
	const w = size / 40; // thin: just enough to split overlapping faces
	const c = "var(--stack-bg, var(--sidebar))";
	return (
		<span
			className="k4-stack flex shrink-0 items-end"
			style={{ height: size + 4 }}
		>
			{shown.map((id, i) => (
				<span
					key={id}
					style={{
						marginLeft: i ? -size * 0.3 : 0,
						zIndex: i,
						filter: i
							? `drop-shadow(${w}px 0 0 ${c}) drop-shadow(-${w}px 0 0 ${c}) drop-shadow(0 ${w}px 0 ${c}) drop-shadow(0 -${w}px 0 ${c})`
							: undefined,
					}}
				>
					<Member id={id} size={size} />
				</span>
			))}
			{members.length > 3 && (
				<span className="ml-0.5 self-center text-[10px] font-medium text-muted-foreground">
					+{members.length - 3}
				</span>
			)}
		</span>
	);
}
