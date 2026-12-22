"use client";
// Video and audio in the chat, shaped like image cards: a loader while the agent makes it,
// and only the metadata loads until the user presses play.
import { DownloadIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DotLoader } from "./dot-loader";
import { link } from "./file-links";
import { FRAME, tile, toRatio } from "./image-card";

export type Media = { key: string; name: string };

export const download = async (key: string) => {
	const u = await link(key);
	if (u) window.location.assign(u);
};
export const clock = (s: number) =>
	Number.isFinite(s)
		? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`
		: "0:00";

export function VideoLoading({ aspect }: { aspect?: string }) {
	return (
		<div
			role="status"
			aria-label="Making the video"
			className={FRAME}
			style={tile(toRatio(aspect))}
		>
			<DotLoader />
		</div>
	);
}

export function VideoCard({ file, aspect }: { file: Media; aspect?: string }) {
	const [url, setUrl] = useState<string | null>(null);
	const [r, setR] = useState(() => toRatio(aspect ?? "16:9"));
	useEffect(() => {
		void link(file.key, true).then(setUrl);
	}, [file.key]);
	return (
		<div className={cn(FRAME, "group/video bg-black")} style={tile(r)}>
			{!url && <DotLoader />}
			{url && (
				// biome-ignore lint/a11y/useMediaCaption: generated or uploaded media has no captions
				<video
					// #t: the browser paints the first frame as the preview.
					src={`${url}#t=0.001`}
					preload="metadata"
					controls
					playsInline
					aria-label={file.name}
					onLoadedMetadata={(e) => {
						const v = e.currentTarget;
						if (v.videoHeight) setR(v.videoWidth / v.videoHeight);
					}}
					className="block size-full object-contain"
				/>
			)}
			<Button
				size="icon-sm"
				variant="ghost"
				aria-label={`Download ${file.name}`}
				className="absolute top-2 right-2 cursor-pointer bg-black/50 text-white opacity-0 transition-opacity group-focus-within/video:opacity-100 group-hover/video:opacity-100 hover:bg-black/70 hover:text-white"
				onClick={() => void download(file.key)}
			>
				<DownloadIcon />
			</Button>
		</div>
	);
}
