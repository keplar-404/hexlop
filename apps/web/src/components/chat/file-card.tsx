"use client";

import { isReplay } from "@repo/shared/replay";
import { DownloadIcon, Trash2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { defaultStyles, FileIcon } from "react-file-icon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";
import { openFile, type ViewFile } from "@/lib/chat-ui";
import { cn } from "@/lib/utils";

type File = ViewFile & { size?: number };

const bytes = new Intl.NumberFormat("en", {
	notation: "compact",
	style: "unit",
	unit: "byte",
	unitDisplay: "narrow",
});
const KEY = "k4.links";
// Signed links stay valid for at least their window (r2.ts presignDownload): 5 min for
// downloads, 1 hour for inline media (backend files.ts). Reuse each a little less.
const TTL = 4 * 60_000;
const INLINE_TTL = 55 * 60_000;
const links = new Map<string, { url: Promise<string | null>; at: number }>();
let saved: Record<string, { url: string; at: number }> = {};
try {
	saved = JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
} catch {}
// The link if it's already known, without waiting: a card that remounts can draw at once.
export function linkNow(key: string, inline?: boolean) {
	const old = saved[`${key}|${inline ?? false}`];
	return old && Date.now() - old.at < (inline ? INLINE_TTL : TTL)
		? old.url
		: null;
}
export function link(key: string, inline?: boolean) {
	const id = `${key}|${inline ?? false}`;
	const ttl = inline ? INLINE_TTL : TTL;
	const hit = links.get(id);
	if (hit && Date.now() - hit.at < ttl) return hit.url;
	const old = saved[id];
	if (old && Date.now() - old.at < ttl) return Promise.resolve(old.url);
	const at = Date.now();
	const url = api.api.files
		.$get({ query: inline ? { key, inline: "1" } : { key } })
		.then(async (r) => (r.ok ? (await r.json()).url : null))
		.catch(() => null);
	links.set(id, { url, at });
	void url.then((u) => {
		if (!u) return;
		for (const [k, v] of Object.entries(saved))
			if (Date.now() - v.at >= INLINE_TTL) delete saved[k];
		saved[id] = { url: u, at };
		try {
			sessionStorage.setItem(KEY, JSON.stringify(saved));
		} catch {}
	});
	return url;
}

export function FileCard({
	file,
	compact,
	onDelete,
}: {
	file: File;
	compact?: boolean;
	onDelete?: () => void;
}) {
	const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
	const openable =
		isReplay(file.name) || !/zip|octet-stream/.test(file.type ?? "zip");
	const image = /^image\/(?!hei)/.test(file.type ?? "");
	const [thumb, setThumb] = useState<string | null>(null);
	useEffect(() => {
		if (image) void link(file.key, true).then(setThumb);
	}, [image, file.key]);
	const meta = [
		ext.toUpperCase(),
		file.size !== undefined && bytes.format(file.size),
	]
		.filter(Boolean)
		.join(" · ");
	const open = () => openFile(file);

	return (
		<Card
			size="sm"
			className={cn(
				"min-w-0 gap-0 py-0",
				compact && "w-fit max-w-64",
				openable && "cursor-pointer transition-colors hover:bg-accent",
			)}
			// The whole card opens the side viewer.
			{...(openable && {
				role: "button",
				tabIndex: 0,
				onClick: open,
				onKeyDown: (e: React.KeyboardEvent) => e.key === "Enter" && open(),
			})}
		>
			<div
				className={cn(
					"flex items-center gap-3 px-3",
					compact ? "py-1.5" : "py-2.5",
				)}
			>
				{thumb ? (
					// biome-ignore lint/performance/noImgElement: a signed R2 link, not a static asset
					<img
						src={thumb}
						alt=""
						className={cn(
							"shrink-0 rounded object-cover",
							compact ? "size-6" : "size-10",
						)}
					/>
				) : (
					<span className={cn("shrink-0", compact ? "w-6" : "w-8")}>
						<FileIcon
							extension={ext}
							{...defaultStyles[ext as keyof typeof defaultStyles]}
						/>
					</span>
				)}
				<span className="min-w-0 flex-1">
					<span className="block truncate font-medium" title={file.name}>
						{file.name}
					</span>
					<span className="block truncate text-xs text-muted-foreground">
						{meta}
					</span>
				</span>
				{!compact && (
					<>
						<Button
							size="icon-sm"
							variant="ghost"
							className="cursor-pointer"
							aria-label={`Download ${file.name}`}
							onClick={async (e) => {
								e.stopPropagation();
								const url = await link(file.key);
								if (url) window.location.assign(url);
							}}
						>
							<DownloadIcon />
						</Button>
						{onDelete && (
							<Button
								size="icon-sm"
								variant="ghost"
								className="cursor-pointer"
								aria-label={`Delete ${file.name}`}
								onClick={(e) => {
									e.stopPropagation();
									onDelete();
								}}
							>
								<Trash2Icon />
							</Button>
						)}
					</>
				)}
			</div>
		</Card>
	);
}
