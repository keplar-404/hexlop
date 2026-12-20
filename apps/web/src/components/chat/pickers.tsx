"use client";

import type { Effort } from "@repo/shared/models";
import {
	ChevronDownIcon,
	ListChecksIcon,
	MessageCircleQuestionIcon,
	ZapIcon,
} from "lucide-react";
import { useState } from "react";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Glide } from "@/components/ui/glide";
import { InputGroupButton } from "@/components/ui/input-group";

export const effortNames: Record<Effort, string> = {
	none: "Off",
	minimal: "Minimal",
	low: "Low",
	medium: "Medium",
	high: "High",
	xhigh: "Extra high",
};

const modes = [
	{ id: "ask", name: "Ask", icon: MessageCircleQuestionIcon },
	{ id: "plan", name: "Plan", icon: ListChecksIcon },
	{ id: "full", name: "Full", icon: ZapIcon },
];

export const defaultMode = "ask";

type PickerProps = { value: string; onChange: (v: string) => void };

// models.dev logo slug per provider/lab name (its ids, not display names).
const logoSlug: Record<string, string> = {
	"Z.ai": "zai",
	"Z.AI": "zai",
	"Together AI": "togetherai",
	"Fireworks AI": "fireworks-ai",
	"Deep Infra": "deepinfra",
	"Moonshot AI": "moonshotai",
	"Hugging Face": "huggingface",
	"Novita AI": "novita-ai",
	"Ollama Cloud": "ollama-cloud",
	"Perplexity Agent": "perplexity",
	"MiniMax (minimax.io)": "minimax",
	"Nebius Token Factory": "nebius",
	"OVHcloud AI Endpoints": "ovhcloud",
	"Liquid Inference": "liquid",
	"Sarvam AI": "sarvam",
	"StepFun (China)": "stepfun",
	"AI/ML API": "aimlapi",
	"Volcengine Ark": "volcengine",
	"BytePlus ModelArk": "byteplus",
	"Tencent TokenHub": "tencent-tokenhub",
	CoreWeave: "wandb",
	"Berget.AI": "berget",
	"Amazon Bedrock": "amazon-bedrock",
	Vertex: "google-vertex",
	"Cloudflare Workers AI": "cloudflare-workers-ai",
	"Snowflake Cortex": "snowflake-cortex",
	"x-ai": "xai",
};
// Brands models.dev lacks: LobeHub's open icon set (pinned).
const lobeSlug: Record<string, string> = {
	"AI21 Labs": "ai21",
	Upstage: "upstage",
	Chutes: "chutes",
	"GMI Cloud": "gmicloud",
	Recraft: "recraft",
	recraft: "recraft",
	"Black Forest Labs": "bfl",
	"black-forest-labs": "bfl",
	"Microsoft AI": "microsoft",
	microsoft: "microsoft",
	Tencent: "tencent",
	tencent: "tencent",
	"ByteDance Seed": "bytedance",
	"bytedance-seed": "bytedance",
	bytedance: "bytedance",
	Qwen: "qwen",
	qwen: "qwen",
	Krea: "krea",
	krea: "krea",
};
const LOBE = "https://unpkg.com/@lobehub/icons-static-svg@1.107.0/icons";

export function ProviderLogo({ provider }: { provider: string }) {
	const [broken, setBroken] = useState(false);
	const lobe = lobeSlug[provider];
	// No logo anywhere (Requesty, Sourceful…) or a failed load: the name's first letter.
	if (broken || NO_LOGO.has(provider))
		return (
			<span
				aria-hidden
				className="grid size-3.5 shrink-0 place-items-center rounded-[3px] bg-foreground/15 text-[8px] leading-none font-semibold"
			>
				{provider.charAt(0).toUpperCase()}
			</span>
		);
	return (
		// biome-ignore lint/performance/noImgElement: tiny remote provider mark
		<img
			src={
				lobe
					? `${LOBE}/${lobe}.svg`
					: `https://models.dev/logos/${logoSlug[provider] ?? provider.toLowerCase()}.svg`
			}
			alt=""
			className="size-3.5 shrink-0 dark:invert"
			onError={() => setBroken(true)}
		/>
	);
}
const NO_LOGO = new Set(["Requesty", "requesty", "Sourceful", "sourceful"]);

export const tokens = (n: number) =>
	n >= 1e6 ? `${Math.round(n / 1e6)}M` : `${Math.round(n / 1e3)}K`;

export function ModePicker({ value, onChange }: PickerProps) {
	const current = modes.find((x) => x.id === value) ?? modes[0];
	const Icon = current.icon;
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<InputGroupButton
						size="sm"
						variant="outline"
						aria-label={`Mode: ${current.name}`}
					/>
				}
			>
				<Icon />
				<span className="hidden @[38rem]:inline">{current.name}</span>
				<ChevronDownIcon className="hidden @[38rem]:block" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start" side="top" className="w-36">
				<Glide items="[role^=menuitem]" />
				<DropdownMenuGroup>
					<DropdownMenuLabel>Mode</DropdownMenuLabel>
					<DropdownMenuRadioGroup value={value} onValueChange={onChange}>
						{modes.map((item) => (
							<DropdownMenuRadioItem key={item.id} value={item.id} closeOnClick>
								<item.icon />
								{item.name}
							</DropdownMenuRadioItem>
						))}
					</DropdownMenuRadioGroup>
				</DropdownMenuGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

export type ImageModel = {
	id: string;
	name: string;
	lab: string;
	edit: boolean;
};
// -2: older cached copies lack `edit`, so they are refetched.
const IMAGE_KEY = "k4-image-models-2";
const IMAGE_TTL = 24 * 60 * 60_000;
let imageList: Promise<ImageModel[]> | undefined;
export const getImageModels = () => {
	try {
		localStorage.removeItem("k4-image-models");
		const saved = JSON.parse(localStorage.getItem(IMAGE_KEY) ?? "null") as {
			at: number;
			list: ImageModel[];
		} | null;
		if (saved && Date.now() - saved.at < IMAGE_TTL && saved.list.length)
			imageList ??= Promise.resolve(saved.list);
	} catch {}
	imageList ??= fetch("https://openrouter.ai/api/v1/images/models")
		.then((r) => (r.ok ? r.json() : { data: [] }))
		.then(
			({
				data,
			}: {
				data: {
					id: string;
					name: string;
					architecture?: { input_modalities?: string[] };
				}[];
			}) =>
				data.map(({ id, name, architecture }) => {
					const [lab, rest] = name.includes(": ")
						? name.split(": ", 2)
						: ["", name];
					return {
						id,
						name: rest,
						lab: lab || id.split("/")[0],
						edit: !!architecture?.input_modalities?.includes("image"),
					};
				}),
		)
		.then((list) => {
			try {
				if (list.length)
					localStorage.setItem(
						IMAGE_KEY,
						JSON.stringify({ at: Date.now(), list }),
					);
			} catch {}
			return list;
		})
		.catch(() => {
			imageList = undefined;
			return [];
		});
	return imageList;
};
