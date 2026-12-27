"use client";

import { isReplay } from "@repo/shared/replay";
import { MaximizeIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ReplayFile } from "@/components/chat/replay-card";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { ViewFile } from "@/lib/chat-ui";
import { drawable, type Shown } from "./file-convert";
import { NotShown } from "./file-note";
import { OfficeFile } from "./file-office";
import { PdfFile } from "./file-pdf";
import { TextFile } from "./file-text";
import { FIT, useKeepPlace, type Zoom, ZoomButtons } from "./file-zoom";

// HTML runs only in the replay sandbox.
export default function FileViewer({ file }: { file: ViewFile }) {
	const box = useRef<HTMLDivElement>(null);
	const area = useRef<HTMLDivElement>(null);
	const [zoom, setZoom] = useState(FIT);
	useKeepPlace(area, zoom.level);
	if (isReplay(file.name, file.type)) return <ReplayFile fileKey={file.key} />;
	return (
		<div
			ref={box}
			// Every viewer inside takes this colour: the app's own scrollbar is too faint to find here.
			className="flex size-full min-w-0 flex-col bg-sidebar [scrollbar-color:#8a8a8a_transparent]"
		>
			<div className="flex h-9 shrink-0 items-center gap-2 border-b pr-2 pl-4">
				<span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
					{file.name}
				</span>
				{/* Sheets have their own zoom, at the bottom. */}
				{!/sheet|excel|csv/.test(file.type ?? "") && (
					<ZoomButtons zoom={zoom} onZoom={setZoom} />
				)}
				{/* The panel is at most 40% of the window: too narrow for a wide sheet or slide. */}
				<Button
					size="icon-sm"
					variant="ghost"
					className="cursor-pointer"
					aria-label="Full screen"
					title="Full screen (Esc to leave)"
					onClick={() =>
						document.fullscreenElement
							? document.exitFullscreen()
							: box.current?.requestFullscreen()
					}
				>
					<MaximizeIcon />
				</Button>
			</div>
			<div
				ref={area}
				className="flex min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain"
			>
				<DocFile file={file} zoom={zoom} />
			</div>
		</div>
	);
}

function DocFile({ file, zoom }: { file: ViewFile; zoom: Zoom }) {
	// undefined: loading; null: no link, or the file could not be read.
	const [shown, setShown] = useState<Shown | null>();
	useEffect(() => {
		let gone = false;
		let made: Shown | null = null;
		const free = () => {
			if (made?.url.startsWith("blob:")) URL.revokeObjectURL(made.url);
		};
		api.api.files
			.$get({ query: { key: file.key, inline: "1" } })
			.then(async (r) => {
				if (!r.ok) return null;
				made = await drawable((await r.json()).url, file.type);
				return made;
			})
			.catch((error) => {
				console.error("file not shown", error);
				return null;
			})
			.then((s) => (gone ? free() : setShown(s)));
		return () => {
			gone = true;
			free();
		};
	}, [file.key, file.type]);

	if (shown === undefined)
		return <p className="p-4 text-muted-foreground">Loading…</p>;
	if (shown === null) return <NotShown />;
	const { url, type = "" } = shown;
	if (type === "application/pdf")
		return <PdfFile url={url} level={zoom.level} />;
	if (type.includes("openxmlformats"))
		return <OfficeFile url={url} type={type} zoom={zoom} />;
	const size = `${zoom.level * 100}%`;
	return (
		// Laid out as at 100%, then enlarged, so it can be scrolled both ways.
		<div
			className="flex shrink-0"
			style={{ zoom: zoom.level, width: size, height: size }}
		>
			<PlainFile url={url} type={type} name={file.name} />
		</div>
	);
}

function PlainFile({
	url,
	type,
	name,
}: {
	url: string;
	type: string;
	name: string;
}) {
	if (type.startsWith("image/"))
		return (
			// biome-ignore lint/performance/noImgElement: a signed R2 link, not a static asset
			<img
				src={url}
				alt={name}
				// White behind a see-through picture: graphs and diagrams are drawn in black.
				className="m-auto max-h-full max-w-full bg-white"
			/>
		);
	if (/^(audio|video)\//.test(type))
		return (
			// biome-ignore lint/a11y/useMediaCaption: user and generated media, no captions exist
			<video src={url} controls className="m-auto max-h-full max-w-full" />
		);
	return <TextFile url={url} type={type} />;
}
