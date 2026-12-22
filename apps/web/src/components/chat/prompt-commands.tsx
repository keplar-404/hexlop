"use client";

import {
	ArchiveIcon,
	AudioLinesIcon,
	BrushCleaningIcon,
	ChartNoAxesCombinedIcon,
	ImageIcon,
	LanguagesIcon,
	LightbulbIcon,
	ListChecksIcon,
	ListCollapseIcon,
	MessageCircleQuestionIcon,
	MusicIcon,
	PenLineIcon,
	SearchIcon,
	SparklesIcon,
	VideoIcon,
	ZapIcon,
} from "lucide-react";
import { type Row, type Skill, skillNames } from "./prompt-sources";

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

const MODES = [
	{
		id: "ask",
		desc: "Ask before changing anything",
		icon: <MessageCircleQuestionIcon />,
	},
	{ id: "plan", desc: "Only plan, web reading only", icon: <ListChecksIcon /> },
	{ id: "full", desc: "Act without asking", icon: <ZapIcon /> },
];

// The / menu: modes, commands and skills. Nothing more after a solo command.
export function slashRows(o: {
	query: string;
	before: string;
	skills: Skill[];
	write: (name: string) => void;
	mode: (m: string) => () => void;
}): Row[] {
	const used = commandsIn(o.before);
	if (used.some((c) => c.solo)) return [];
	const rows: Row[] = [
		...MODES.map((m) => ({
			key: `/${m.id}`,
			name: `/${m.id}`,
			desc: m.desc,
			icon: m.icon,
			section: "Modes",
			run: o.mode(m.id),
		})),
		...COMMANDS.filter((c) => !c.solo || !used.length).map((c) => ({
			key: c.name,
			name: c.name,
			desc: c.desc,
			icon: c.icon,
			section: c.solo ? "Actions" : "Commands",
			run: () => o.write(c.name),
		})),
		...o.skills.map((k) => ({
			key: `skill:${k.name}`,
			name: `/${k.name}`,
			desc: k.description,
			icon: <SparklesIcon />,
			section: "Skills",
			run: () => o.write(`/${k.name}`),
		})),
	];
	return rows.filter((r) => r.name.slice(1).toLowerCase().startsWith(o.query));
}
