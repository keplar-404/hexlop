"use client";

import { typeOf } from "@repo/shared/files";
import { UPLOAD_DAYS, uploadExpired } from "@repo/shared/upload-age";
import type { EveMessage } from "eve/react";
import { memo } from "react";
import { AudioCard } from "@/components/chat/audio-card";
import { CallCard, callOf } from "@/components/chat/call-card";
import { FileCard } from "@/components/chat/file-card";
import { ImageCard } from "@/components/chat/image-card";
import { VideoCard } from "@/components/chat/media-card";
import { isCommand } from "@/components/chat/prompt-commands";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Message, MessageContent } from "@/components/ui/message";

export const textOf = (m: EveMessage) =>
	m.parts.flatMap((p) => (p.type === "text" ? [p.text] : [])).join("");

const ATTACHED = /\n\n\(Attached .+, file id `([^`]+)`\.\)[\s\S]*$/;

export const withCommands = (
	text: string,
	mark = "mx-0.5 rounded-md border border-primary/25 bg-primary/10 px-1 font-medium text-foreground",
) =>
	text.split(/((?<=^|\s)\/[\w-]+(?=\s|$))/).map((s, i) =>
		i % 2 && isCommand(s) ? (
			<mark
				// biome-ignore lint/suspicious/noArrayIndexKey: fixed order, text only
				key={i}
				className={mark}
			>
				{s}
			</mark>
		) : (
			s
		),
	);

export const UserMessage = memo(function UserMessage({
	message,
}: {
	message: EveMessage;
}) {
	const text = textOf(message);
	const call = callOf(text);
	const key = ATTACHED.exec(text)?.[1];
	const part = message.parts.find((p) => p.type === "file");
	const name =
		part?.filename ?? decodeURIComponent(key?.split("/").pop() ?? "");
	const gone = !!key && uploadExpired(key);
	const files =
		key && !gone
			? [{ key, name, size: part?.size, type: part?.mediaType ?? typeOf(name) }]
			: [];
	return (
		<Message align="end">
			<MessageContent className="items-end gap-2">
				{gone && (
					<p className="rounded-lg border border-dashed px-3 py-1.5 text-xs text-muted-foreground">
						{name} · attached files are deleted after {UPLOAD_DAYS} days
					</p>
				)}
				{files.length > 0 &&
					(/^(image\/(?!hei)|video\/)/.test(files[0].type ?? "") ? (
						// Same cards as the agent's media: loader, reveal, hover, full view or player.
						<div className="flex w-full max-w-sm justify-end">
							{files[0].type?.startsWith("video/") ? (
								<VideoCard file={files[0]} />
							) : (
								<ImageCard file={files[0]} />
							)}
						</div>
					) : files[0].type?.startsWith("audio/") ? (
						<AudioCard file={files[0]} />
					) : (
						<div className="flex flex-wrap justify-end gap-2">
							{files.map((f) => (
								<FileCard key={f.key} file={f} compact />
							))}
						</div>
					))}
				{call ? (
					<CallCard call={call} />
				) : (
					<Bubble align="end" variant="muted">
						<BubbleContent className="whitespace-pre-wrap px-3.5 py-2.5 text-base leading-7">
							{withCommands(text.replace(ATTACHED, ""))}
						</BubbleContent>
					</Bubble>
				)}
			</MessageContent>
		</Message>
	);
});
