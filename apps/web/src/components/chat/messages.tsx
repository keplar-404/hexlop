"use client";
import type { EveMessage } from "eve/react";
import { memo } from "react";
import { Streamdown } from "streamdown";
import { AudioCard, AudioLoading } from "@/components/chat/audio-card";
import { FileCard } from "@/components/chat/file-card";
import { ImageCard, ImageLoading } from "@/components/chat/image-card";
import { VideoCard, VideoLoading } from "@/components/chat/media-card";
import { ReplayCard } from "@/components/chat/replay-card";
import type { Replay } from "@/components/chat/replay-data";
import {
	Message,
	MessageContent,
	MessageFooter,
} from "@/components/ui/message";
import { Actions } from "./message-actions";
import { isRunning, RUNNING } from "./message-time";
import { memberReplies, type StartOrder, splitTurn } from "./split-turn";
import { StepFace } from "./step-face";
import { Steps } from "./steps";

const FILE_TOOLS = new Set(["share_file", "media", "video"]);

// Settled rows skip re-render: `order` is rebuilt every render but only matters while streaming.
export const AssistantMessage = memo(
	AssistantMessageView,
	(a, b) =>
		a.message === b.message &&
		a.streaming === b.streaming &&
		a.speaker === b.speaker &&
		a.failed === b.failed &&
		(!b.streaming || a.order === b.order),
);
function AssistantMessageView({
	message,
	streaming,
	order,
	speaker,
	failed,
}: {
	message: EveMessage;
	streaming: boolean;
	order?: StartOrder;
	// Group chat: who answered, shown by the face when the turn has no Steps block.
	speaker?: string;
	failed?: boolean;
}) {
	const turn = splitTurn(message.parts, order);
	const steps = turn.steps;
	// Group chat: members answer in their own words; the Admin's text shows only when none did.
	const members = memberReplies(steps);
	const reply = members.length ? "" : turn.reply;
	const copy = members.length
		? members.map((m) => `${m.name}: ${m.text}`).join("\n\n")
		: reply;
	const running = streaming || steps.some(isRunning);
	const files = message.parts.flatMap((p) => {
		const f = (
			p.type === "tool" && FILE_TOOLS.has(p.name) ? p.output : undefined
		) as
			| { key?: unknown; name?: unknown; size?: unknown; type?: unknown }
			| undefined;
		return typeof f?.key === "string" &&
			typeof f.name === "string" &&
			typeof f.size === "number"
			? [
					{
						key: f.key,
						name: f.name,
						size: f.size,
						type: typeof f.type === "string" ? f.type : undefined,
					},
				]
			: [];
	});
	const isImage = (f: { type?: string }) =>
		/^image\/(?!hei)/.test(f.type ?? "");
	const images = files.filter(isImage);
	const isVideo = (f: { type?: string }) => !!f.type?.startsWith("video/");
	const isAudio = (f: { type?: string }) => !!f.type?.startsWith("audio/");
	const videos = files.filter(isVideo);
	const audios = files.filter(isAudio);
	const others = files.filter((f) => !isImage(f) && !isVideo(f) && !isAudio(f));
	// The media tool's `aspect` ("16:9") shapes the loader and the card before the image loads.
	const shapes = new Map<string, string>();
	const making: { id: string; aspect?: string }[] = [];
	const filming: { id: string; aspect?: string }[] = [];
	const sounding: { id: string; what: string }[] = [];
	for (const p of message.parts) {
		if (p.type !== "tool") continue;
		if (p.name === "video") {
			const a = (p.input as { aspectRatio?: unknown } | undefined)?.aspectRatio;
			const aspect =
				typeof a === "string" && /^\d+:\d+$/.test(a) ? a : undefined;
			const key = (p.output as { key?: unknown } | undefined)?.key;
			if (RUNNING.has(p.state)) filming.push({ id: p.callId, aspect });
			else if (typeof key === "string" && aspect) shapes.set(key, aspect);
			continue;
		}
		if (p.name !== "media") continue;
		const input = p.input as { kind?: unknown; aspect?: unknown } | undefined;
		if (input?.kind === "music" || input?.kind === "speech") {
			if (RUNNING.has(p.state))
				sounding.push({
					id: p.callId,
					what: input.kind === "music" ? "song" : "speech",
				});
			continue;
		}
		if (input?.kind !== "image" && input?.kind !== "edit") continue;
		const aspect =
			typeof input.aspect === "string" && /^\d+:\d+$/.test(input.aspect)
				? input.aspect
				: undefined;
		const key = (p.output as { key?: unknown } | undefined)?.key;
		if (RUNNING.has(p.state)) making.push({ id: p.callId, aspect });
		else if (typeof key === "string" && aspect) shapes.set(key, aspect);
	}
	const replays = message.parts.flatMap((p) => {
		const r = (
			p.type === "tool" && p.name === "visual_replay" ? p.output : undefined
		) as Partial<Replay> | undefined;
		return typeof r?.key === "string" && typeof r.name === "string"
			? [
					{
						key: r.key,
						name: r.name,
						title: typeof r.title === "string" ? r.title : undefined,
					},
				]
			: [];
	});
	const content = (
		<>
			{members.map((m) => (
				<div key={m.id} className="flex flex-col gap-1">
					<span className="text-xs font-medium text-muted-foreground">
						{m.name}
					</span>
					<Streamdown className="min-w-0 text-sm leading-relaxed">
						{m.text}
					</Streamdown>
				</div>
			))}
			{reply && (
				<Streamdown
					className="min-w-0 text-sm leading-relaxed"
					isAnimating={streaming}
				>
					{reply}
				</Streamdown>
			)}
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
			{!streaming && copy && (
				<MessageFooter className="-ml-2 px-0">
					<Actions text={copy} />
				</MessageFooter>
			)}
		</>
	);
	return (
		<Message>
			<MessageContent className="gap-3">
				{running || steps.length > 0 ? (
					<>
						<Steps
							id={message.id}
							steps={steps}
							running={running}
							failed={failed || message.metadata?.status === "failed"}
							answered={!!copy}
						/>
						{/* Under the steps, lined up with them (avatar 44px + 4px gap). */}
						<div className="-mt-3 flex min-w-0 flex-col gap-3 pl-12">
							{content}
						</div>
					</>
				) : (
					// No steps: the answer takes their place beside the face.
					<div className="flex min-w-0 items-start gap-1">
						<StepFace state="idle" />
						<div className="flex min-w-0 flex-1 flex-col gap-3 pt-2.5">
							{speaker && (
								<span className="-mb-2 text-xs font-medium text-muted-foreground">
									{speaker}
								</span>
							)}
							{content}
						</div>
					</div>
				)}
			</MessageContent>
		</Message>
	);
}

export function PendingAssistant() {
	return (
		<Message>
			<MessageContent>
				<Steps id="pending" steps={[]} running />
			</MessageContent>
		</Message>
	);
}
