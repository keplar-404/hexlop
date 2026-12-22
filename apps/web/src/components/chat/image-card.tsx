"use client";
// A generated image in the chat: dot-matrix loader while it's made, a light sweep that
// reveals it, a dark hover gradient with download and full view, and a zoom-in viewer.
import { DownloadIcon, Maximize2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DotLoader } from "./dot-loader";
import { link, linkNow } from "./file-links";
import { ImageViewer } from "./image-viewer";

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

export type Shot = { key: string; name: string };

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
