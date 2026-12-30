"use client";

import { SettingsIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { openSettings } from "@/features/credits/usage";
import { api } from "@/lib/api";
import type { Graph } from "./data";
import { DEFAULTS, type Node, toGraph } from "./graph-filter";
import { GraphLegend } from "./graph-legend";
import { GraphSettings } from "./graph-settings";
import { NodeCard } from "./node-card";
import { useCanvas } from "./use-canvas";
import { useLapse } from "./use-lapse";

// The graph of all uploaded files, or of one. `action`: a button beside its settings.
export function GraphView({
	file,
	action,
}: {
	file?: string;
	action?: React.ReactNode;
}) {
	const [data, setData] = useState<Graph | null>();
	const [settings, setSettings] = useState(DEFAULTS);
	const [open, setOpen] = useState(false);
	const [picked, setPicked] = useState<Node | null>(null);

	useEffect(() => {
		void api.api.library.graph
			.$get({ query: file ? { file } : {} })
			.then(async (r) => (r.ok ? r.json() : null))
			.catch(() => null)
			.then(setData);
	}, [file]);
	const all = useMemo(() => data && toGraph(data), [data]);
	const { until, play } = useLapse(all?.nodes);
	const { box, unpick } = useCanvas(all, settings, until, setPicked);
	const { search, hidden } = settings;

	return (
		<div className="relative h-full overflow-hidden border-t border-border">
			<div ref={box} className="absolute inset-0" />
			{!!all?.nodes.length && (
				<>
					<Input
						type="search"
						aria-label="Search the graph"
						placeholder="Search the graph"
						className="absolute top-3 left-3 h-8 w-60 max-w-[calc(100%-11rem)] bg-card/80 backdrop-blur"
						value={search}
						onChange={(e) =>
							setSettings({ ...settings, search: e.target.value })
						}
					/>
					{!picked && (
						<div className="absolute right-3 bottom-3 left-3">
							<GraphLegend
								nodes={all.nodes}
								hidden={hidden}
								onChange={(hidden) => setSettings({ ...settings, hidden })}
							/>
						</div>
					)}
				</>
			)}
			<div className="absolute top-3 right-3 flex max-h-[calc(100%-1.5rem)] flex-col items-end gap-2">
				<div className="flex items-center gap-2">
					<Button
						size="icon-sm"
						variant="outline"
						aria-label="Graph settings"
						aria-expanded={open}
						onClick={() => setOpen(!open)}
					>
						<SettingsIcon />
					</Button>
					{action}
				</div>
				{open && (
					<div className="overflow-y-auto rounded-lg bg-card p-3 shadow-lg ring-1 ring-border">
						<GraphSettings
							value={settings}
							onChange={setSettings}
							onPlay={play}
						/>
					</div>
				)}
			</div>
			{picked && all && (
				<NodeCard
					node={picked}
					links={all.links}
					onClose={() => {
						setPicked(null);
						unpick();
					}}
				/>
			)}
			{(data === null || (data && !data.dots.length)) && (
				<div className="absolute inset-0 m-auto flex h-fit flex-col items-center gap-3 px-6 text-center text-muted-foreground">
					{data
						? "Upload contracts, reports or notes, and this draws who and what they talk about, and how it connects across files."
						: "Could not load the graph. Reload the page."}
					{data && (
						<Button size="sm" onClick={() => openSettings("files")}>
							Upload files
						</Button>
					)}
				</div>
			)}
			{data?.more && (
				<p className="absolute top-14 left-3 text-xs text-muted-foreground">
					Only the 3,000 most linked things are shown. Open one file's graph to
					see the rest.
				</p>
			)}
		</div>
	);
}
