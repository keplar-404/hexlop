"use client";
// A generated image in the chat: dot-matrix loader while it's made, a light sweep that
// reveals it, a dark hover gradient with download and full view, and a zoom-in viewer.
import { DownloadIcon, Maximize2Icon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { DotLoader } from "./dot-loader";
import { link, linkNow } from "./file-card";

export const FRAME = "relative overflow-hidden rounded-xl border bg-card";

// Shown while the media tool is still making the image.
// Justified rows: every tile in a row is ROW px tall and as wide as its ratio
// (flex-grow by ratio keeps the heights equal once a row stretches to fill).
const ROW = 200;
export const tile = (r: number) => ({
	aspectRatio: String(r),
	flexGrow: r,
	flexBasis: `${r * ROW}px`,
});
// "16:9" → 1.78; square when the tool got no aspect.
export const toRatio = (aspect?: string) => {
	const [w, h] = (aspect ?? "1:1").split(":").map(Number);
	return w > 0 && h > 0 ? w / h : 1;
};

export function ImageLoading({ aspect }: { aspect?: string }) {
	return (
		<div
			role="status"
			aria-label="Making the image"
			className={FRAME}
			style={tile(toRatio(aspect))}
		>
			<DotLoader />
		</div>
	);
}

type Shot = { key: string; name: string };

// Images already revealed this tab: coming back to a chat shows them at once, no loader or sweep.
const revealed = new Map<string, number>(); // key → its real width/height

export function ImageCard({
	file,
	aspect,
	group,
}: {
	file: Shot;
	aspect?: string;
	// The message's images: full view pages through them.
	group?: Shot[];
}) {
	const seen = revealed.has(file.key);
	const [url, setUrl] = useState<string | null>(() =>
		seen ? linkNow(file.key, true) : null,
	);
	const [loaded, setLoaded] = useState(seen);
	// The image's real shape wins once it loads.
	const [r, setR] = useState(() => revealed.get(file.key) ?? toRatio(aspect));
	// Dots stay under the image until the sweep has shown all of it.
	const [shown, setShown] = useState(seen);
	const [open, setOpen] = useState(false);
	useEffect(() => {
		void link(file.key, true).then(setUrl);
	}, [file.key]);
	const download = async () => {
		const u = await link(file.key);
		if (u) window.location.assign(u);
	};
	return (
		<div className={cn(FRAME, "group/image")} style={tile(r)}>
			{!shown && <DotLoader />}
			{url && (
				<button
					type="button"
					aria-label={`View ${file.name} full size`}
					onClick={() => setOpen(true)}
					className={cn(
						"relative block size-full cursor-zoom-in",
						loaded ? !shown && "image-reveal" : "absolute inset-0 opacity-0",
					)}
					onAnimationEnd={() => {
						revealed.set(file.key, r);
						setShown(true);
					}}
				>
					{/* biome-ignore lint/performance/noImgElement: a signed R2 link, not a static asset */}
					<img
						src={url}
						alt={file.name}
						onLoad={(e) => {
							const i = e.currentTarget;
							if (i.naturalHeight) setR(i.naturalWidth / i.naturalHeight);
							setLoaded(true);
						}}
						className="block size-full object-cover"
					/>
				</button>
			)}
			{loaded && (
				<div className="pointer-events-none absolute inset-0 flex items-end justify-between gap-2 bg-linear-to-t from-black/75 via-black/15 to-transparent p-3 opacity-0 transition-opacity duration-200 group-focus-within/image:opacity-100 group-hover/image:opacity-100">
					<span className="truncate text-xs font-medium text-white/90">
						{file.name}
					</span>
					<span className="pointer-events-auto flex gap-1">
						<Button
							size="icon-sm"
							variant="ghost"
							aria-label={`Download ${file.name}`}
							className="cursor-pointer text-white hover:bg-white/15 hover:text-white"
							onClick={() => void download()}
						>
							<DownloadIcon />
						</Button>
						<Button
							size="icon-sm"
							variant="ghost"
							aria-label={`View ${file.name} full size`}
							className="cursor-pointer text-white hover:bg-white/15 hover:text-white"
							onClick={() => setOpen(true)}
						>
							<Maximize2Icon />
						</Button>
					</span>
				</div>
			)}
			{open && (
				<ImageViewer
					group={group ?? [file]}
					start={Math.max(
						0,
						(group ?? [file]).findIndex((g) => g.key === file.key),
					)}
					onClose={() => setOpen(false)}
				/>
			)}
		</div>
	);
}

// Full view of one message's images: arrows, ←/→ keys, touch swipe and trackpad swipe.
function ImageViewer({
	group,
	start,
	onClose,
}: {
	group: Shot[];
	start: number;
	onClose: () => void;
}) {
	const [i, setI] = useState(start);
	const [url, setUrl] = useState<string | null>(null);
	const shot = group[i];
	const many = group.length > 1;
	const go = (d: number) =>
		setI((n) => Math.min(group.length - 1, Math.max(0, n + d)));
	useEffect(() => {
		let live = true;
		void link(shot.key, true).then((u) => live && setUrl(u));
		return () => {
			live = false;
		};
	}, [shot.key]);
	// On the window: focus can sit anywhere while the viewer is open.
	useEffect(() => {
		if (!many) return;
		// One trackpad swipe = one step: sum sideways wheel, then pause briefly.
		let dx = 0;
		let until = 0;
		const key = (e: KeyboardEvent) => {
			if (e.key === "ArrowLeft") go(-1);
			if (e.key === "ArrowRight") go(1);
		};
		const wheel = (e: WheelEvent) => {
			if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Date.now() < until)
				return;
			dx += e.deltaX;
			if (Math.abs(dx) > 60) {
				go(dx > 0 ? 1 : -1);
				dx = 0;
				until = Date.now() + 450;
			}
		};
		// Capture: the dialog stops arrow keys before they bubble.
		window.addEventListener("keydown", key, true);
		window.addEventListener("wheel", wheel);
		return () => {
			window.removeEventListener("keydown", key, true);
			window.removeEventListener("wheel", wheel);
		};
	});
	const down = useRef<number | null>(null);
	return (
		<Dialog open onOpenChange={(o) => !o && onClose()}>
			<DialogContent
				className="w-auto max-w-[92vw] touch-pan-y bg-transparent p-0 ring-0 duration-200 sm:max-w-[92vw]"
				onPointerDown={(e) => {
					down.current = e.clientX;
				}}
				onPointerUp={(e) => {
					const dx = down.current === null ? 0 : e.clientX - down.current;
					down.current = null;
					if (many && Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
				}}
			>
				<DialogTitle className="sr-only">{shot.name}</DialogTitle>
				{url && (
					// biome-ignore lint/performance/noImgElement: a signed R2 link, not a static asset
					<img
						key={shot.key}
						src={url}
						alt={shot.name}
						draggable={false}
						className="max-h-[88vh] max-w-[92vw] animate-in rounded-xl object-contain shadow-2xl fade-in-0 select-none"
					/>
				)}
				{many && (
					<span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white tabular-nums">
						{i + 1} / {group.length}
					</span>
				)}
			</DialogContent>
		</Dialog>
	);
}
