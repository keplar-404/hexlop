"use client";

import { useState } from "react";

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
	ideogram: "ideogram",
	kling: "kling",
	pixverse: "pixverse",
	Meta: "meta",
	"meta-llama": "meta",
};

// Brands neither set has: their own mark, in public/logos/ (from the company's site).
const LOCAL: Record<string, string> = {
	"Prime Intellect": "/logos/prime-intellect.png",
	"prime-intellect": "/logos/prime-intellect.png",
};

const LOBE = "https://unpkg.com/@lobehub/icons-static-svg@1.107.0/icons";

export function ProviderLogo({ provider }: { provider: string }) {
	const [broken, setBroken] = useState(false);
	const lobe = lobeSlug[provider];
	// No logo anywhere (Requesty, Mureka…) or a failed load: the name's first letter.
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
				LOCAL[provider] ??
				(lobe
					? `${LOBE}/${lobe}.svg`
					: `https://models.dev/logos/${logoSlug[provider] ?? provider.toLowerCase()}.svg`)
			}
			alt=""
			className="size-3.5 shrink-0 dark:invert"
			onError={() => setBroken(true)}
		/>
	);
}

const NO_LOGO = new Set([
	"Requesty",
	"requesty",
	"Sourceful",
	"sourceful",
	"mureka",
]);
