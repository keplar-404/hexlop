"use client";

import { type Effort, effortNames } from "@repo/shared/effort-names";
// The prompt bar's model pickers (chat, vision, image, video, music), one pop-up each,
// laid out after T3 Chat's: a logo rail to narrow by maker, two-line rows with
// cost and capability marks, a search box on top.
import { models } from "@repo/shared/models-list";
import {
	ChevronDownIcon,
	EyeIcon,
	ImageIcon,
	MessageSquareTextIcon,
	MusicIcon,
	VideoIcon,
} from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { MediaPicker } from "./media-picker";
import { Picker } from "./model-picker";
import { useModelRows } from "./model-rows";

export function ModelStudio({
	model,
	effort,
	onModel,
	onEffort,
	vision,
	onVision,
	image,
	onImage,
	video,
	onVideo,
	music,
	onMusic,
}: {
	model: string;
	effort: string | undefined;
	onModel: (v: string) => void;
	onEffort: (v: Effort) => void;
	vision: string;
	onVision: (v: string) => void;
	image: string;
	onImage: (v: string) => void;
	video: string;
	onVideo: (v: string) => void;
	music: string;
	onMusic: (v: string) => void;
}) {
	const { chatAll, chatRows, visionRows, imageRows, videoRows, musicRows } =
		useModelRows();
	const m = chatAll.find((x) => x.id === model) ?? models[0];
	const e = m.efforts.find((x) => x === effort) ?? m.defaultEffort;
	const textOnly = m.vision === false;

	return (
		<>
			<Picker
				rows={chatRows}
				value={m.id}
				onChange={onModel}
				label={`Model: ${m.name}${e ? `, reasoning: ${effortNames[e]}` : ""}`}
				search="Search models"
				trigger={
					<>
						<MessageSquareTextIcon className="size-3.5" />
						<span className="min-w-0 truncate text-left @[30rem]:w-16">
							{m.name}
						</span>
						{m.price[0] + m.price[1] === 0 && (
							<span className="shrink-0 rounded-full bg-emerald-500/15 px-1.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
								Free
							</span>
						)}
						{e && (
							<span className="hidden text-muted-foreground @[34rem]:inline">
								{effortNames[e]}
							</span>
						)}
						<ChevronDownIcon className="hidden @[30rem]:block" />
					</>
				}
				footer={(close) =>
					m.efforts.length > 0 && (
						<div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-t px-3.5 py-2.5">
							<span className="shrink-0 text-xs text-muted-foreground">
								Reasoning
							</span>
							<ToggleGroup
								aria-label={`Reasoning for ${m.name}`}
								size="sm"
								spacing={0}
								value={e ? [e] : []}
								onValueChange={(v) => {
									if (v[0]) onEffort(v[0] as Effort);
									close();
								}}
								className="min-w-0 flex-1 basis-64 flex-wrap rounded-lg bg-foreground/5 p-0.5"
							>
								{m.efforts.map((x) => (
									<ToggleGroupItem
										key={x}
										value={x}
										title={x === m.defaultEffort ? "Default" : undefined}
										className="h-6 flex-auto rounded-md px-1.5 text-xs data-[pressed]:bg-background data-[pressed]:shadow-xs"
									>
										{effortNames[x]}
									</ToggleGroupItem>
								))}
							</ToggleGroup>
						</div>
					)
				}
			/>
			{textOnly && (
				<MediaPicker
					kind="Vision"
					rows={visionRows}
					value={vision}
					onChange={onVision}
					icon={<EyeIcon className="size-3.5" />}
					wide
				/>
			)}
			<MediaPicker
				kind="Image"
				rows={imageRows}
				value={image}
				onChange={onImage}
				icon={<ImageIcon className="size-3.5" />}
			/>
			<MediaPicker
				kind="Video"
				rows={videoRows}
				value={video}
				onChange={onVideo}
				icon={<VideoIcon className="size-3.5" />}
			/>
			<MediaPicker
				kind="Music"
				rows={musicRows}
				value={music}
				onChange={onMusic}
				icon={<MusicIcon className="size-3.5" />}
			/>
		</>
	);
}
