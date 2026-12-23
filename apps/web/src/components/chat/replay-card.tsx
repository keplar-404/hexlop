"use client";

import { REPLAY_TYPE, replayDocument } from "@repo/shared/replay";
import { ChartNoAxesCombinedIcon, DownloadIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { openFile } from "@/lib/chat-ui";
import { useNonce } from "@/lib/nonce";
import { loadReplay, type Replay, scriptsAllowed, signed } from "./replay-data";

const STALL_MS = 8000;

function ReplayFrame({ html }: { html: string }) {
	const [scripts] = useState(scriptsAllowed);
	const nonce = useNonce();
	const ref = useRef<HTMLIFrameElement>(null);
	const [stuck, setStuck] = useState(false);
	const [run, setRun] = useState(0);

	// biome-ignore lint/correctness/useExhaustiveDependencies: `run` restarts the watchdog on reload
	useEffect(() => {
		if (!scripts) return;
		// From mount, not the first beat: a page that never starts is stuck too.
		let last = performance.now();
		const onMessage = (e: MessageEvent) => {
			if (e.source !== ref.current?.contentWindow) return;
			if (e.data?.hexlopreplay !== "alive") return;
			last = performance.now();
		};
		window.addEventListener("message", onMessage);
		const timer = setInterval(() => {
			if (performance.now() - last > STALL_MS) setStuck(true);
		}, 1000);
		return () => {
			window.removeEventListener("message", onMessage);
			clearInterval(timer);
		};
	}, [scripts, run]);

	if (stuck)
		return (
			<div className="flex flex-col items-center gap-2 rounded-lg border p-6 text-sm text-muted-foreground">
				This replay stopped responding.
				<Button
					size="sm"
					variant="outline"
					onClick={() => {
						setStuck(false);
						setRun((n) => n + 1);
					}}
				>
					Reload
				</Button>
			</div>
		);
	return (
		<iframe
			key={run}
			ref={ref}
			title="Visual replay"
			// No allow-same-origin: the page can't reach Hexlop's cookies, storage or DOM.
			sandbox={scripts ? "allow-scripts" : ""}
			srcDoc={replayDocument(html, scripts, nonce)}
			referrerPolicy="no-referrer"
			className="h-full w-full rounded-lg border bg-white"
		/>
	);
}

// A card in the chat; Open shows the replay in the right panel.
export function ReplayCard({ replay }: { replay: Replay }) {
	const title = replay.title ? `Replay: ${replay.title}` : "Visual replay";
	const download = async () => {
		const url = await signed(replay.key);
		if (url) window.location.assign(url);
	};
	return (
		<Card size="sm" className="min-w-0 px-3 py-2.5">
			<div className="flex items-center gap-3">
				<ChartNoAxesCombinedIcon className="size-5 shrink-0 text-primary" />
				<span className="min-w-0 flex-1 truncate font-medium" title={title}>
					{title}
				</span>
				<Button
					size="sm"
					variant="outline"
					onClick={() =>
						openFile({ key: replay.key, name: replay.name, type: REPLAY_TYPE })
					}
				>
					Open
				</Button>
				<Button
					size="icon-sm"
					variant="ghost"
					aria-label="Download replay"
					onClick={download}
				>
					<DownloadIcon />
				</Button>
			</div>
		</Card>
	);
}

// The right panel's viewer for any .html file.
export function ReplayFile({ fileKey }: { fileKey: string }) {
	const [html, setHtml] = useState<string | null>();
	useEffect(() => {
		void loadReplay(fileKey).then(setHtml);
	}, [fileKey]);
	if (html === undefined)
		return <p className="p-4 text-muted-foreground">Loading…</p>;
	if (html === null)
		return <p className="p-4 text-destructive">Could not open the file.</p>;
	return (
		<div className="h-full w-full p-2">
			<ReplayFrame html={html} />
		</div>
	);
}
