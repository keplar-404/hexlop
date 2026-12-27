"use client";

import { useEffect, useRef, useState } from "react";
import { NotShown } from "./file-note";
import type { Zoom } from "./file-zoom";

// Draws .docx, .xlsx and .pptx files here in the browser; the file goes to no converter and no other
// company. Each reader is large, so only the one this file needs is downloaded.
async function viewerFor(box: HTMLElement, type: string) {
	// Laid out off the page's thread, so a heavy file doesn't freeze the app, and the first pages show
	// while the rest are still being laid out. Only the pages in view are drawn.
	const mode = "worker" as const;
	const progressiveLayout = true;
	if (type.includes("word")) {
		const { DocxScrollViewer } = await import("@silurus/ooxml/docx");
		return new DocxScrollViewer(box, { mode, progressiveLayout });
	}
	if (type.includes("sheet")) {
		const { XlsxViewer } = await import("@silurus/ooxml/xlsx");
		return new XlsxViewer(box, { mode });
	}
	const { PptxScrollViewer } = await import("@silurus/ooxml/pptx");
	return new PptxScrollViewer(box, { mode, progressiveLayout });
}

export function OfficeFile({
	url,
	type,
	zoom,
}: {
	url: string;
	type: string;
	zoom: Zoom;
}) {
	const box = useRef<HTMLDivElement>(null);
	const shown = useRef<Awaited<ReturnType<typeof viewerFor>>>(undefined);
	const level = useRef(1);
	const [state, setState] = useState<"loading" | "shown" | "failed">("loading");
	useEffect(() => {
		const el = box.current;
		if (!el) return;
		const stop = new AbortController();
		let viewer: Awaited<ReturnType<typeof viewerFor>> | undefined;
		(async () => {
			const res = await fetch(url, { signal: stop.signal });
			if (!res.ok) throw new Error(`File answered ${res.status}`);
			const bytes = await res.arrayBuffer();
			const made = await viewerFor(el, type);
			if (stop.signal.aborted) return made.destroy();
			viewer = made;
			await made.load(bytes);
			if (stop.signal.aborted) return;
			shown.current = made;
			setState("shown");
		})().catch((error) => {
			if (stop.signal.aborted) return;
			console.error("office file not shown", error);
			setState("failed");
		});
		return () => {
			stop.abort();
			shown.current = undefined;
			viewer?.destroy();
		};
	}, [url, type]);
	useEffect(() => {
		const viewer = shown.current;
		if (!viewer) return;
		if (zoom.level === 1) viewer.fitWidth();
		else viewer.setScale((viewer.getScale() * zoom.level) / level.current);
		level.current = zoom.level;
	}, [zoom]);
	return (
		<div className="relative size-full">
			{/* The app's scrollbars are see-through light, made for dark: on a white sheet they can't be seen. */}
			<div
				ref={box}
				className={
					state === "failed"
						? "hidden"
						: "size-full [--ooxml-xlsx-chrome-scrollbar-color:#8a8a8a_#e8e8e8]"
				}
			/>
			{state === "loading" && (
				<p className="absolute top-0 p-4 text-muted-foreground">Loading…</p>
			)}
			{state === "failed" && <NotShown />}
		</div>
	);
}
