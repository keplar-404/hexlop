"use client";

import {
	ArchiveIcon,
	AudioLinesIcon,
	BrushCleaningIcon,
	ChartNoAxesCombinedIcon,
	ImageIcon,
	LanguagesIcon,
	LightbulbIcon,
	ListCollapseIcon,
	MusicIcon,
	PenLineIcon,
	SearchIcon,
	VideoIcon,
} from "lucide-react";
import { skillNames } from "./prompt-sources";

export type Command = {
	name: string;
	desc: string;
	icon: React.ReactNode;
	solo?: boolean;
};

export const COMMANDS: Command[] = [
	{ name: "/search", desc: "Search the web", icon: <SearchIcon /> },
	{ name: "/image", desc: "Make an image", icon: <ImageIcon /> },
	{ name: "/video", desc: "Make a short video (paid)", icon: <VideoIcon /> },
	{ name: "/music", desc: "Make a song or clip", icon: <MusicIcon /> },
	{
		name: "/speech",
		desc: "Read text aloud as audio",
		icon: <AudioLinesIcon />,
	},
	{ name: "/translate", desc: "Translate text", icon: <LanguagesIcon /> },
	{ name: "/explain", desc: "Explain simply", icon: <LightbulbIcon /> },
	{
		name: "/visual-replay",
		desc: "Visual report of this chat, or an @chat",
		icon: <ChartNoAxesCombinedIcon />,
	},
	{ name: "/rewrite", desc: "Rewrite or polish text", icon: <PenLineIcon /> },
	{
		name: "/summarize",
		desc: "Summarize this chat, or what you add",
		icon: <ListCollapseIcon />,
		solo: true,
	},
	{
		name: "/compact",
		desc: "Shrink this chat's memory to free context",
		icon: <ArchiveIcon />,
		solo: true,
	},
	{
		name: "/clear",
		desc: "Delete this chat's history and start fresh",
		icon: <BrushCleaningIcon />,
		solo: true,
	},
];

export const isCommand = (word: string) => {
	const w = word.toLowerCase();
	return COMMANDS.some((c) => c.name === w) || skillNames.has(w);
};

export const commandsIn = (text: string) =>
	[...text.matchAll(/(?:^|\s)(\/[\w-]+)(?=\s|$)/g)]
		.map((m) => COMMANDS.find((c) => c.name === m[1].toLowerCase()))
		.filter((c): c is Command => !!c);

export function tokenOf(draft: string) {
	const m = /(^|\s)([@/])([\w-]*)$/.exec(draft);
	return m
		? {
				kind: m[2] === "@" ? ("at" as const) : ("slash" as const),
				query: m[3].toLowerCase(),
				start: m.index + m[1].length,
			}
		: null;
}
