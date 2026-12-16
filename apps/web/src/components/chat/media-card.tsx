"use client";
// Video and audio in the chat, shaped like image cards: a loader while the agent makes it,
// and only the metadata loads until the user presses play.
import {
	DownloadIcon,
	LoaderCircleIcon,
	PauseIcon,
	PlayIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DotLoader } from "./dot-loader";
import { link } from "./file-card";
import { FRAME, tile, toRatio } from "./image-card";

type Media = { key: string; name: string };

const download = async (key: string) => {
	const u = await link(key);
	if (u) window.location.assign(u);
};
const clock = (s: number) =>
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

const BAR =
	"flex w-full max-w-md items-center gap-3 rounded-xl border bg-card px-3 py-2";

export function AudioLoading({ what = "song" }: { what?: string }) {
	const [s, setS] = useState(0);
	useEffect(() => {
		const t = setInterval(() => setS((n) => n + 1), 1000);
		return () => clearInterval(t);
	}, []);
	return (
		<div role="status" aria-label={`Making the ${what}`} className={BAR}>
			<span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted">
				<LoaderCircleIcon className="size-4 animate-spin text-muted-foreground" />
			</span>
			<span className="min-w-0 flex-1">
				<span className="block text-sm font-medium">Making {what}…</span>
				<span aria-hidden className="mt-1 flex h-3 items-center gap-0.5">
					{Array.from({ length: 28 }, (_, i) => (
						<span
							// biome-ignore lint/suspicious/noArrayIndexKey: fixed decorative bars
							key={i}
							className="h-full w-1 origin-center animate-[eq-bounce_900ms_ease-in-out_infinite] rounded-full bg-muted-foreground/40 motion-reduce:animate-none"
							style={{ animationDelay: `${(i * 70) % 900}ms` }}
						/>
					))}
				</span>
			</span>
			<span className="text-xs text-muted-foreground tabular-nums">
				{clock(s)}
			</span>
		</div>
	);
}

export function AudioCard({ file }: { file: Media }) {
	const ref = useRef<HTMLAudioElement>(null);
	const [url, setUrl] = useState<string | null>(null);
	const [playing, setPlaying] = useState(false);
	const [t, setT] = useState(0);
	const [d, setD] = useState(Number.NaN);
	useEffect(() => {
		void link(file.key, true).then(setUrl);
	}, [file.key]);
	return (
		<div className={cn(BAR, "animate-in fade-in-0")}>
			{url && (
				// biome-ignore lint/a11y/useMediaCaption: generated or uploaded audio has no captions
				<audio
					ref={ref}
					src={url}
					preload="metadata"
					onLoadedMetadata={(e) => setD(e.currentTarget.duration)}
					onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
					onPlay={() => setPlaying(true)}
					onPause={() => setPlaying(false)}
					onEnded={(e) => {
						setPlaying(false);
						e.currentTarget.currentTime = 0;
					}}
				/>
			)}
			<Button
				size="icon-sm"
				aria-label={playing ? `Pause ${file.name}` : `Play ${file.name}`}
				disabled={!url}
				className="size-8 shrink-0 cursor-pointer rounded-full"
				onClick={() => {
					const a = ref.current;
					if (a?.paused) void a.play();
					else a?.pause();
				}}
			>
				{playing ? <PauseIcon /> : <PlayIcon className="ml-px" />}
			</Button>
			<span className="min-w-0 flex-1">
				<span className="block truncate text-sm font-medium" title={file.name}>
					{file.name}
				</span>
				{/* A thin track with a primary fill; the real range input sits on top, invisible, for seeking. */}
				<span className="relative mt-1.5 block h-1 rounded-full bg-muted">
					<span
						className="absolute inset-y-0 left-0 rounded-full bg-primary"
						style={{ width: `${d > 0 ? Math.min(100, (t / d) * 100) : 0}%` }}
					/>
					<input
						type="range"
						aria-label={`Seek ${file.name}`}
						min={0}
						max={Number.isFinite(d) ? d : 0}
						step={0.1}
						value={t}
						onChange={(e) => {
							if (ref.current) ref.current.currentTime = Number(e.target.value);
						}}
						className="absolute -inset-y-1.5 inset-x-0 w-full cursor-pointer opacity-0"
					/>
				</span>
			</span>
			<span className="text-xs text-muted-foreground tabular-nums">
				{clock(t)} / {clock(d)}
			</span>
			<Button
				size="icon-sm"
				variant="ghost"
				aria-label={`Download ${file.name}`}
				className="cursor-pointer"
				onClick={() => void download(file.key)}
			>
				<DownloadIcon />
			</Button>
		</div>
	);
}
