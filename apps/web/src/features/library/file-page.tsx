"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { FIT, ZoomButtons } from "@/components/file-zoom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { openSettings } from "@/features/credits/usage";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { OneFile } from "./data";
import { GraphDialog } from "./graph-dialog";
import { Marks } from "./marks";

const PdfFile = dynamic(
	() => import("@/components/file-pdf").then((m) => m.PdfFile),
	{ ssr: false },
);

// One file: the page as it looks, with the passage a source chip points to marked, and what we read.
export function FilePage({ id, n }: { id: string; n?: number }) {
	// A little before the passage, so it is seen in its place.
	const [from, setFrom] = useState(Math.max(0, (n ?? 0) - 5));
	const [data, setData] = useState<OneFile | null>();
	const [picked, setPicked] = useState(n);
	const [zoom, setZoom] = useState(FIT);
	const here = useRef<HTMLButtonElement>(null);
	useEffect(() => {
		let live = true;
		void api.api.library[":id"]
			.$get({ param: { id }, query: { from: String(from) } })
			.then(async (r) => (r.ok ? r.json() : null))
			.catch(() => null)
			.then((d) => live && setData(d));
		return () => {
			live = false;
		};
	}, [id, from]);
	useEffect(() => {
		if (data) here.current?.scrollIntoView({ block: "center" });
	}, [data]);

	if (data === null)
		return (
			<p className="p-6 text-muted-foreground">
				This file is no longer in your uploads.
			</p>
		);
	if (!data) return <Skeleton className="m-6 h-96" />;
	const marks = data.passages.find((p) => p.n === picked)?.marks ?? [];
	return (
		<div className="flex h-full min-h-0 flex-col">
			<div className="flex items-center gap-2 px-6 pb-3">
				<button
					type="button"
					onClick={() => openSettings("files")}
					className="text-sm text-muted-foreground hover:text-foreground"
				>
					All files
				</button>
				<h1 className="mr-auto min-w-0 truncate font-semibold">
					{data.file.name}
				</h1>
				{data.shown === "pdf" && <ZoomButtons zoom={zoom} onZoom={setZoom} />}
				<GraphDialog file={id} label="Graph" />
			</div>
			<div className="flex min-h-0 flex-1 flex-col border-t border-border md:flex-row">
				{data.shown !== "text" && (
					<div className="min-h-0 min-w-0 flex-3 bg-muted/40">
						{data.shown === "pdf" ? (
							<PdfFile url={data.url} level={zoom.level} marks={marks} />
						) : (
							<div className="size-full overflow-auto p-3">
								<div className="relative">
									{/* biome-ignore lint/performance/noImgElement: a signed R2 link, not a static asset */}
									<img src={data.url} alt={data.file.name} className="w-full" />
									<Marks marks={marks} page={1} />
								</div>
							</div>
						)}
					</div>
				)}
				<div className="min-h-0 min-w-0 flex-2 overflow-y-auto border-l border-border p-3">
					{from > 0 && (
						<Button
							size="sm"
							variant="ghost"
							onClick={() => setFrom(Math.max(0, from - 30))}
						>
							Earlier
						</Button>
					)}
					{data.passages.map((p) => (
						<button
							key={p.n}
							type="button"
							ref={p.n === picked ? here : undefined}
							onClick={() => setPicked(p.n)}
							className={cn(
								"block w-full rounded-lg px-3 py-2 text-left text-sm whitespace-pre-wrap transition-colors hover:bg-muted",
								p.n === picked && "bg-primary/10 ring-1 ring-primary/40",
							)}
						>
							<span className="block text-xs text-muted-foreground">
								Page {p.page}
								{p.unsure && " · hard to read, check it on the page"}
							</span>
							{p.text}
						</button>
					))}
					{data.more && (
						<Button
							size="sm"
							variant="ghost"
							onClick={() => setFrom(from + data.passages.length)}
						>
							Later
						</Button>
					)}
				</div>
			</div>
		</div>
	);
}
