"use client";

import type { Mark } from "@repo/shared/library-split";
import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { Marks } from "@/features/library/marks";
import { NotShown } from "./file-note";
import { useKeepPlace } from "./file-zoom";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
	"pdfjs-dist/build/pdf.worker.min.mjs",
	import.meta.url,
).toString();

const GAP = 12;

// One page, drawn only while it is near the screen: a long PDF would fill the memory of a phone.
function LazyPage({
	number,
	width,
	ratio,
	marks,
}: {
	number: number;
	width: number;
	ratio: number;
	marks: Mark[];
}) {
	const box = useRef<HTMLDivElement>(null);
	const [near, setNear] = useState(false);
	const [height, setHeight] = useState(0);
	useEffect(() => {
		const el = box.current;
		if (!el) return;
		const seen = new IntersectionObserver(([e]) => setNear(e.isIntersecting), {
			root: el.closest("[data-pdf]"),
			rootMargin: "800px 0px",
		});
		seen.observe(el);
		return () => seen.disconnect();
	}, []);
	return (
		<div
			ref={box}
			// The page's own shape once known, else the first page's, so the scrollbar stays steady.
			// The gap grows with the page, so zooming keeps the place even in a long file.
			style={{
				width,
				height: width * (height || ratio),
				marginBottom: width * 0.03,
			}}
			data-page={number}
			className="relative mx-auto overflow-hidden bg-white"
		>
			{near && (
				<Page
					pageNumber={number}
					width={width}
					loading=""
					onLoadSuccess={(p) => setHeight(p.originalHeight / p.originalWidth)}
				/>
			)}
			<Marks marks={marks} page={number} />
		</div>
	);
}

const NONE: Mark[] = [];

export function PdfFile({
	url,
	level,
	marks = NONE,
}: {
	url: string;
	level: number;
	// The places to show, from the library: the view goes to the first one.
	marks?: Mark[];
}) {
	const box = useRef<HTMLDivElement>(null);
	const [fit, setFit] = useState(0);
	const width = fit * level;
	const [doc, setDoc] = useState<{ pages: number; ratio: number }>();
	useEffect(() => {
		const el = box.current;
		if (!el) return;
		const size = new ResizeObserver(() => setFit(el.clientWidth - 2 * GAP));
		size.observe(el);
		return () => size.disconnect();
	}, []);
	useKeepPlace(box, level);
	const ready = !!doc && fit > 0;
	useEffect(() => {
		const [first] = marks;
		const el = box.current;
		if (!ready || !first || !el) return;
		const page = el.querySelector(`[data-page="${first.page}"]`);
		if (!page) return;
		const at = page.getBoundingClientRect();
		el.scrollTop +=
			at.top -
			el.getBoundingClientRect().top +
			(at.height * first.box[1]) / 1000 -
			80;
	}, [ready, marks]);
	return (
		<div
			ref={box}
			data-pdf
			className="size-full overflow-auto p-3 scrollbar-gutter-stable overscroll-contain"
		>
			<Document
				file={url}
				// Else React hides the whole panel while a page loads, and `loading` and `error` do nothing.
				suspense={false}
				externalLinkTarget="_blank"
				externalLinkRel="noopener noreferrer"
				loading={<p className="text-muted-foreground">Loading…</p>}
				error={<NotShown />}
				onLoadSuccess={async (pdf) => {
					const { width: w, height: h } = (await pdf.getPage(1)).getViewport({
						scale: 1,
					});
					setDoc({ pages: pdf.numPages, ratio: h / w });
				}}
			>
				{doc &&
					width > 0 &&
					Array.from({ length: doc.pages }, (_, i) => (
						<LazyPage
							// biome-ignore lint/suspicious/noArrayIndexKey: a PDF's pages never move
							key={i}
							number={i + 1}
							width={width}
							ratio={doc.ratio}
							marks={marks}
						/>
					))}
			</Document>
		</div>
	);
}
