import { PLANS } from "@repo/shared/credits";
import { AtSign, AudioLines, Brain, KeyRound, Sparkles } from "lucide-react";

// The landing page, from the design in docs (design.html). Styles: css/, script: landing-effects.tsx.
// Logos from models.dev, like the model picker.
export const PROVIDERS = [
	["openrouter", "OpenRouter"],
	["anthropic", "Anthropic"],
	["openai", "OpenAI"],
	["google", "Google"],
	["deepseek", "DeepSeek"],
	["mistral", "Mistral"],
	["xai", "xAI"],
	["meta", "Meta"],
	["moonshotai", "Moonshot"],
	["alibaba", "Qwen"],
	["groq", "Groq"],
	["perplexity", "Perplexity"],
] as const;
export const APPS = [
	["gmail", "Gmail"],
	["airtable", "Airtable"],
	["googlesheets", "Google Sheets"],
	["notion", "Notion"],
	["github", "GitHub"],
	["googlecalendar", "Google Calendar"],
	["hubspot", "HubSpot"],
	["stripe", "Stripe"],
] as const;
// Same lines as Settings > Plan & usage.
export const FEATURES = [
	"Unlimited agents and groups",
	"Routines on a schedule or app events",
	"Images, video, music and voice",
	"Skills and your own MCP servers",
	"Your own AI keys: chat at 0 credits",
];
export const PERKS = {
	starter: "For light use and getting started",
	standard: "For daily work with agents and the computer",
	premium: "For heavy computer and media use",
};
// Real limits from the product (PROJECT.md); keep in step when they change.
export const STATS = [
	["2,500+", "apps to connect"],
	["~50", "model providers"],
	[`$${PLANS.starter.price}`, "a month to start"],
	["24/7", "agents that work while you sleep"],
];
// Only what the other sections don't already show.
export const MORE = [
	[
		Brain,
		"Memory per agent",
		"Each agent keeps its own notes about you. You can read and edit them.",
	],
	[
		AtSign,
		"Ask your other agents",
		"Type @name and another agent joins the chat to help.",
	],
	[
		Sparkles,
		"Skills",
		"Upload a skill once. Any agent can follow it, or you call it with /.",
	],
	[
		AudioLines,
		"Media and voice",
		"Images, video, music and speech. Type by voice, hear replies read aloud.",
	],
	[
		KeyRound,
		"Your own keys",
		"Chat on your own provider keys and it costs no credits.",
	],
] as const;
