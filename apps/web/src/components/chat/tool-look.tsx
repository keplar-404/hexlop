"use client";

import { slugsIn } from "@repo/shared/routines";
import {
	AppWindowIcon,
	BlocksIcon,
	BookOpenIcon,
	BotIcon,
	BrainIcon,
	CalculatorIcon,
	CalendarClockIcon,
	ClapperboardIcon,
	ClipboardListIcon,
	ClockIcon,
	FileTextIcon,
	GlobeIcon,
	HandIcon,
	ImageIcon,
	type LucideIcon,
	MicIcon,
	MonitorIcon,
	MusicIcon,
	PlugIcon,
	SearchIcon,
	SquareTerminalIcon,
	VideoIcon,
	WrenchIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { type App, loadConnected } from "./prompt-sources";
import { appActions, helperAction } from "./tool-app";

// What each tool is called and looks like to the user: [pattern, icon, name], first match wins.
const LOOKS: [RegExp, LucideIcon, string][] = [
	[/^(profile|chat)__/, BrainIcon, "Memory"],
	[/^(browser|computer_browser)$/, GlobeIcon, "Browser harness"],
	[/^(app|computer_app)$/, AppWindowIcon, "CUA computer harness"],
	[/^computer_shell$/, SquareTerminalIcon, "Computer terminal"],
	[/_computer$/, MonitorIcon, "Cloud computer"],
	[/^web_search$/, SearchIcon, "Web search"],
	[/^web_fetch$/, GlobeIcon, "Web page"],
	[/skill|^get_tag_list$/, BookOpenIcon, "Skills"],
	[/records$/, ClipboardListIcon, "Records"],
	[/file$|^file_|^extract_assets$/, FileTextIcon, "Files"],
	[/^media$/, ImageIcon, "Images and audio"],
	[/^video$/, ClapperboardIcon, "Video"],
	[/^song$/, MusicIcon, "Music"],
	[/^visual_replay$/, ClapperboardIcon, "Visual replay"],
	[/^voice$/, MicIcon, "Voice"],
	[/^meeting/, VideoIcon, "Meetings"],
	[/routine/, CalendarClockIcon, "Routines"],
	[/agents?$/, BotIcon, "Agents"],
	[/^use_connector$/, PlugIcon, "Your connector"],
	[/^connect_app$|^apps__/, BlocksIcon, "Your apps"],
	[/^calculate$/, CalculatorIcon, "Calculator"],
	[/^time$/, ClockIcon, "Clock"],
	[/^(ask_question|request_approval)$/, HandIcon, "Question for you"],
];

// The tool's icon and name, or for a connected app's action that app's logo, name and action.
export function useToolLook(tool: string, input: unknown) {
	const slugs = tool.startsWith("apps__") ? slugsIn(input) : [];
	const needed = slugs.length > 0;
	const [connected, setConnected] = useState<App[]>([]);
	useEffect(() => {
		if (needed) void loadConnected().then(setConnected);
	}, [needed]);
	const { apps, action } = appActions(slugs, connected);
	const [, Icon, name] = LOOKS.find(([p]) => p.test(tool)) ?? [
		0,
		WrenchIcon,
		tool.replaceAll("_", " "),
	];
	return {
		icon: apps.length ? <AppLogos apps={apps} fallback={<Icon />} /> : <Icon />,
		name: apps.length ? apps.map((a) => a.name).join(", ") : name,
		action: action ?? helperAction(tool),
	};
}

function AppLogos({
	apps,
	fallback,
}: {
	apps: App[];
	fallback: React.ReactNode;
}) {
	const [broken, setBroken] = useState(false);
	if (broken) return fallback;
	return (
		<span className="flex -space-x-1">
			{apps.slice(0, 3).map((a) => (
				// biome-ignore lint/performance/noImgElement: small remote app logo; the white tile keeps dark logos (GitHub) visible
				<img
					key={a.slug}
					src={a.logo}
					alt=""
					onError={() => setBroken(true)}
					className="size-4 rounded-[4px] bg-white p-px"
				/>
			))}
		</span>
	);
}
