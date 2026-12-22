"use client";
import type { EveMessage } from "eve/react";
import { AudioCard, AudioLoading } from "@/components/chat/audio-card";
import { FileCard } from "@/components/chat/file-card";
import { ImageCard, ImageLoading } from "@/components/chat/image-card";
import { VideoCard, VideoLoading } from "@/components/chat/media-card";
import { ReplayCard } from "@/components/chat/replay-card";
import { turnMedia } from "./turn-media";

// Under a reply: images and videos in justified rows, audio, other files, replays.
export function MessageMedia({ parts }: { parts: EveMessage["parts"] }) {
	const {
		images,
		videos,
		audios,
		others,
		shapes,
		making,
		filming,
		sounding,
		replays,
	} = turnMedia(parts);
	return (
		<>
			{(images.length > 0 ||
				making.length > 0 ||
				videos.length > 0 ||
				filming.length > 0) && (
				// Justified rows: one height per row, widths from each image's ratio.
				<div className="flex max-w-3xl flex-wrap gap-2">
					{images.map((f) => (
						<ImageCard
							key={f.key}
							file={f}
							aspect={shapes.get(f.key)}
							group={images}
						/>
					))}
					{making.map((m) => (
						<ImageLoading key={m.id} aspect={m.aspect} />
					))}
					{videos.map((f) => (
						<VideoCard key={f.key} file={f} aspect={shapes.get(f.key)} />
					))}
					{filming.map((m) => (
						<VideoLoading key={m.id} aspect={m.aspect} />
					))}
					{/* Takes the last row's spare width, so its tiles keep the row height. */}
					<div aria-hidden className="grow-[999]" />
				</div>
			)}
			{(audios.length > 0 || sounding.length > 0) && (
				<div className="flex flex-col gap-2">
					{audios.map((f) => (
						<AudioCard key={f.key} file={f} />
					))}
					{sounding.map((m) => (
						<AudioLoading key={m.id} what={m.what} />
					))}
				</div>
			)}
			{others.length > 0 && (
				<div className="grid gap-2 sm:grid-cols-2">
					{others.map((f) => (
						<FileCard key={f.key} file={f} />
					))}
				</div>
			)}
			{replays.map((r) => (
				<ReplayCard key={r.key} replay={r} />
			))}
		</>
	);
}
