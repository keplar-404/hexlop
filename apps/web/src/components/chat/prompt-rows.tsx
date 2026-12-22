"use client";

import { GlobeIcon, MessageSquareIcon, PaperclipIcon } from "lucide-react";
import type { CachedListItem } from "@/lib/chat-cache";
import type { Chip } from "./prompt-chips";
import { type App, appIcon, type McpServer, type Row } from "./prompt-sources";

// A row that adds a chip (`@key`) to the message.
const chipRow = (
	chip: (c: Chip) => () => void,
	key: string,
	name: string,
	desc: string,
	icon: React.ReactNode,
	section: string,
): Row => ({
	key,
	name,
	desc,
	icon,
	section,
	run: chip({ key: `@${key}`, label: name, icon, text: `@${name} ` }),
});

// The @ menu: tools, other chats, the user's servers, then apps.
export function atRows(o: {
	query: string;
	chats: CachedListItem[];
	servers: McpServer[];
	apps: App[];
	attach?: () => void;
	chip: (c: Chip) => () => void;
	done: () => void;
	write: (name: string) => void;
}): Row[] {
	const tools: Row[] = [
		{
			key: "attach",
			name: "Add photos & files",
			desc: o.attach ? "Upload from your device" : "Send a message first",
			icon: <PaperclipIcon />,
			section: "Tools",
			run: () => {
				o.done();
				o.attach?.();
			},
		},
		{
			key: "web",
			name: "Web search",
			desc: "Look things up on the web",
			icon: <GlobeIcon />,
			section: "Tools",
			run: () => o.write("/search"),
		},
	];
	return [
		...tools.filter((r) => r.name.toLowerCase().includes(o.query)),
		...o.chats
			.filter(
				(c) =>
					!location.pathname.endsWith(c.id) &&
					c.title.toLowerCase().includes(o.query),
			)
			.slice(0, 5)
			.map((c) =>
				chipRow(
					o.chip,
					`chat:${c.id}`,
					c.title,
					"Ask this chat's agent",
					<MessageSquareIcon />,
					"Chats",
				),
			),
		...o.servers
			.filter((m) => m.name.includes(o.query))
			.map((m) =>
				chipRow(
					o.chip,
					`mcp:${m.name}`,
					m.name,
					m.host,
					appIcon({}),
					"Your servers",
				),
			),
		...o.apps.map((a) => ({
			...chipRow(
				o.chip,
				a.slug,
				a.name,
				a.connected ? "" : "Not connected yet",
				appIcon(a),
				"Apps",
			),
			app: a,
		})),
	];
}
