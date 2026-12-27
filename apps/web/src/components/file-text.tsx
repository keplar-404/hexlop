"use client";

import { useEffect, useState } from "react";
import { ReplyText } from "@/components/chat/reply-text";

// A longer file would freeze the page; the rest is in the download.
const MAX_BYTES = 2_000_000;

// A text or code file as it is; Markdown looks like it does in the chat.
export function TextFile({ url, type }: { url: string; type?: string }) {
	// undefined: loading; null: could not be read.
	const [text, setText] = useState<string | null>();
	const [cut, setCut] = useState(false);
	useEffect(() => {
		const stop = new AbortController();
		fetch(url, {
			signal: stop.signal,
			headers: { Range: `bytes=0-${MAX_BYTES - 1}` },
		})
			// 416: an empty file has no bytes to ask for.
			.then(async (r) => {
				if (!r.ok) return r.status === 416 ? "" : null;
				const bytes = await r.arrayBuffer();
				if (!stop.signal.aborted) setCut(bytes.byteLength === MAX_BYTES);
				return new TextDecoder().decode(bytes);
			})
			.catch(() => null)
			.then((t) => !stop.signal.aborted && setText(t));
		return () => stop.abort();
	}, [url]);
	if (text === undefined)
		return <p className="p-4 text-muted-foreground">Loading…</p>;
	if (text === null)
		return <p className="p-4 text-destructive">Could not open the file.</p>;
	if (text === "")
		return <p className="p-4 text-muted-foreground">This file is empty.</p>;
	// Text never holds a zero character; programs, databases and archives do.
	if (text.includes("\0"))
		return (
			<p className="p-4 text-muted-foreground">
				This file isn't text, so it can't be shown here. Download it to open it.
			</p>
		);
	const code =
		type === "application/octet-stream" || /json|xml/.test(type ?? "");
	return (
		<div className="w-full min-w-0 p-6">
			{type === "text/markdown" ? (
				<ReplyText text={text} />
			) : (
				<pre
					className={`${code ? "font-mono" : "font-sans"} text-sm leading-6 wrap-anywhere whitespace-pre-wrap`}
				>
					{text}
				</pre>
			)}
			{cut && (
				<p className="pt-4 text-muted-foreground">
					Long files show only their first 2 MB. Download it for the rest.
				</p>
			)}
		</div>
	);
}
