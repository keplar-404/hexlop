"use client";

// The prompt bar's model pickers (chat, vision, image, video), one pop-up each,
// laid out after T3 Chat's: a logo rail to narrow by maker, two-line rows with
// cost and capability marks, a search box on top.
import { type Effort, mediaModels, visionModels } from "@repo/shared/models";
import { models } from "@repo/shared/models-list";
import { ChevronDownIcon, EyeIcon, ImageIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useOwnMedia, useOwnModels } from "@/lib/providers";
import { cn } from "@/lib/utils";
import { getImageModels, type ImageModel } from "./image-models";
import { type Cap, labOf, Picker, type Row, tier } from "./model-picker";
import { effortNames } from "./pickers";
import { ProviderLogo } from "./provider-logo";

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
}) {
	const own = useOwnModels();
	const media = useOwnMedia();
	const chatAll = [...models, ...own];
	const m = chatAll.find((x) => x.id === model) ?? models[0];
	const e = m.efforts.find((x) => x === effort) ?? m.defaultEffort;
	const textOnly = m.vision === false;
	const [images, setImages] = useState<ImageModel[]>([]);
	useEffect(() => {
		void getImageModels().then(setImages);
	}, []);

	const chatRows: Row[] = chatAll.map((x) => ({
		id: x.id,
		name: x.name,
		note: x.description,
		group: x.id.startsWith("byok:") ? `byok:${x.via}` : x.provider,
		logo: x.provider,
		cost: tier(x),
		caps: [
			...(x.vision === false ? [] : (["vision"] as const)),
			...(x.efforts.length ? (["reasoning"] as const) : []),
		],
	}));
	const visionRows: Row[] = visionModels
		.map((x) => ({
			id: x.id,
			name: x.name,
			note: "Reads images for a text-only chat model",
			group: labOf(x.id),
			logo: labOf(x.id),
			cost: x.id.endsWith(":free") ? "Free" : "$",
			caps: ["vision"] as Cap[],
		}))
		.concat(
			// The user's own chat models that read images.
			own
				.filter((x) => x.vision !== false)
				.map((x) => ({
					id: x.id,
					name: x.name,
					note: "Reads images, on your key",
					group: `byok:${x.via}`,
					logo: x.provider,
					cost: "Your key",
					caps: ["vision"],
				})),
		);
	const imageRows: Row[] = images.map((x) => ({
		id: x.id,
		name: x.name,
		note: x.id,
		group: x.lab,
		logo: labOf(x.id),
		caps: x.edit ? (["edits"] as Cap[]) : [],
	}));
	const ownRow = (x: { id: string; name: string; provider: string }) => ({
		id: x.id,
		name: x.name,
		note: "Runs on your key",
		group: `byok:${x.provider}`,
		logo: labOf(x.id.slice(5)),
		cost: "Your key",
		caps: [] as Cap[],
	});
	imageRows.push(
		...media.image.map(ownRow),
		// An OpenRouter key runs any OpenRouter image model.
		...(media.liveImage
			? images.map((x) => ({
					...ownRow({
						id: `byok:openrouter/${x.id}`,
						name: x.name,
						provider: media.liveImage ?? "",
					}),
					logo: labOf(x.id),
					caps: x.edit ? (["edits"] as Cap[]) : [],
				}))
			: []),
	);
	const videoRows: Row[] = mediaModels.video
		.map((x) => ({
			id: x.id,
			name: x.name,
			note: `$${x.price["480p"]}/s at 480p · $${x.price["1080p"]}/s at 1080p`,
			group: labOf(x.id),
			logo: labOf(x.id),
			caps: [] as Cap[],
		}))
		.concat(media.video.map(ownRow));
	const nameIn = (rows: Row[], id: string) =>
		rows.find((r) => r.id === id)?.name ?? id.split("/").pop() ?? "";
	const logoIn = (rows: Row[], id: string) => {
		const r = rows.find((x) => x.id === id);
		return r ? <ProviderLogo provider={r.logo} /> : null;
	};
	const label = (text: string, width = "@[30rem]:inline-block") => (
		<>
			<span className={cn("hidden w-16 truncate text-left", width)}>
				{text}
			</span>
			<ChevronDownIcon className="hidden @[30rem]:block" />
		</>
	);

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
						<ProviderLogo provider={m.provider} />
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
						<div className="flex shrink-0 items-center gap-3 border-t px-3.5 py-2.5">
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
								className="w-full rounded-lg bg-foreground/5 p-0.5"
							>
								{m.efforts.map((x) => (
									<ToggleGroupItem
										key={x}
										value={x}
										title={x === m.defaultEffort ? "Default" : undefined}
										className="h-6 flex-1 rounded-md px-1.5 text-xs data-[pressed]:bg-background data-[pressed]:shadow-xs"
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
				<Picker
					rows={visionRows}
					value={vision}
					onChange={onVision}
					label={`Vision model: ${nameIn(visionRows, vision)}`}
					search="Search vision models"
					trigger={
						<>
							<EyeIcon className="size-3.5" />
							{label(nameIn(visionRows, vision), "@[34rem]:inline-block")}
						</>
					}
				/>
			)}
			<Picker
				rows={imageRows}
				value={image}
				onChange={onImage}
				label={`Image model: ${nameIn(imageRows, image)}`}
				search="Search image models"
				trigger={
					<>
						{logoIn(imageRows, image) ?? <ImageIcon />}
						{label(nameIn(imageRows, image))}
					</>
				}
			/>
			<Picker
				rows={videoRows}
				value={video}
				onChange={onVideo}
				label={`Video model: ${nameIn(videoRows, video)}`}
				search="Search video models"
				trigger={
					<>
						{logoIn(videoRows, video)}
						{label(nameIn(videoRows, video))}
					</>
				}
			/>
		</>
	);
}
