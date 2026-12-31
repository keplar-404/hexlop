"use client";

import { FileCard } from "@/components/chat/file-card";
import { ImageCard } from "@/components/chat/image-card";
import { VideoCard } from "@/components/chat/media-card";
import type { Approval } from "./draft-actions";

// What goes out with a draft: pictures and videos to look at, other files as cards to open.
export function DraftFiles({ files }: { files: Approval["files"] }) {
	if (!files.length) return null;
	const images = files.filter((f) => /^image\/(?!hei)/.test(f.type));
	return (
		<div className="flex max-h-[40vh] flex-wrap items-start gap-2 overflow-auto">
			{files.map((f) =>
				images.includes(f) ? (
					<ImageCard key={f.key} file={f} group={images} />
				) : f.type.startsWith("video/") ? (
					<VideoCard key={f.key} file={f} />
				) : (
					<FileCard key={f.key} file={f} />
				),
			)}
		</div>
	);
}
