"use client";

import {
	GlobeIcon,
	ListChecksIcon,
	MessageCircleQuestionIcon,
	MessageSquareIcon,
	PaperclipIcon,
	SearchIcon,
	SparklesIcon,
	XIcon,
	ZapIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type CachedListItem, getCachedList } from "@/lib/chat-cache";
import { MenuList } from "./menu-list";
import { COMMANDS, type Command, commandsIn, tokenOf } from "./prompt-commands";
import {
	type App,
	appIcon,
	COMMON,
	getMcp,
	getSkills,
	loadConnected,
	type McpServer,
	type Row,
	type Skill,
	searchApps,
} from "./prompt-sources";

type Chip = { key: string; label: string; icon: React.ReactNode; text: string };

export function usePromptMenu({
	draft,
	setDraft,
	focus,
	attach,
	setMode,
}: {
	draft: string;
	setDraft: (v: string) => void;
	focus: () => void;
	attach?: () => void;
	setMode: (m: string) => void;
}) {
	const [plus, setPlus] = useState(false);
	const [dismissed, setDismissed] = useState(false);
	const nav = useRef<(e: React.KeyboardEvent) => boolean>(() => false);
	const [search, setSearch] = useState("");
	const [connected, setConnected] = useState<App[]>([]);
	const [found, setFound] = useState<{
		q: string;
		apps: App[];
		cursor: number | null;
		loading: boolean;
	}>({ q: "", apps: [], cursor: null, loading: false });
	const [chips, setChips] = useState<Chip[]>([]);
	const [skills, setSkills] = useState<Skill[]>([]);
	const [servers, setServers] = useState<McpServer[]>([]);
	const [chatList, setChatList] = useState<CachedListItem[]>([]);
	const token = dismissed ? null : tokenOf(draft);
	const kind = plus ? "at" : token?.kind;
	const query = (plus ? search : (token?.query ?? "")).trim().toLowerCase();

	useEffect(() => {
		if (kind === "at") {
			void loadConnected().then(setConnected);
			void getMcp().then(setServers);
			void getCachedList().then((l) => setChatList(l ?? []));
		}
		if (kind === "slash") void getSkills().then(setSkills);
	}, [kind]);

	useEffect(() => {
		if (kind !== "at" || !query) return;
		setFound({ q: query, apps: [], cursor: null, loading: true });
		const t = setTimeout(() => {
			searchApps(query)
				.then((r) =>
					setFound((f) =>
						f.q === query ? { q: query, ...r, loading: false } : f,
					),
				)
				.catch(() => setFound((f) => ({ ...f, loading: false })));
		}, 200);
		return () => clearTimeout(t);
	}, [kind, query]);
	const asked = useRef("");
	const more = () => {
		if (found.loading || found.cursor === null) return;
		const { q, cursor } = found;
		if (asked.current === `${q}:${cursor}`) return;
		asked.current = `${q}:${cursor}`;
		setFound((f) => ({ ...f, loading: true }));
		searchApps(q, cursor)
			.then((r) =>
				setFound((f) =>
					f.q === q
						? {
								q,
								apps: [
									...f.apps,
									...r.apps.filter(
										(a) => !f.apps.some((x) => x.slug === a.slug),
									),
								],
								cursor: r.cursor,
								loading: false,
							}
						: f,
				),
			)
			.catch(() => setFound((f) => ({ ...f, loading: false })));
	};

	const done = () => {
		if (token) setDraft(draft.slice(0, token.start));
		setPlus(false);
		setSearch("");
		focus();
	};
	const chip = (c: Chip) => () => {
		setChips((cs) => [...cs.filter((x) => x.key !== c.key), c]);
		done();
	};
	const mode = (m: string) => () => {
		setMode(m);
		done();
	};
	const appRow = (a: App): Row => ({
		key: a.slug,
		name: a.name,
		desc: a.connected ? "" : "Not connected yet",
		icon: appIcon(a),
		section: "Apps",
		app: a,
		run: chip({
			key: `@${a.slug}`,
			label: a.name,
			icon: appIcon(a),
			text: `@${a.name} `,
		}),
	});

	const mcpRow = (m: McpServer): Row => ({
		key: `mcp:${m.name}`,
		name: m.name,
		desc: m.host,
		icon: appIcon({}),
		section: "Your servers",
		run: chip({
			key: `@mcp:${m.name}`,
			label: m.name,
			icon: appIcon({}),
			text: `@${m.name} `,
		}),
	});

	const chatRow = (c: CachedListItem): Row => ({
		key: `chat:${c.id}`,
		name: c.title,
		desc: "Ask this chat's agent",
		icon: <MessageSquareIcon />,
		section: "Chats",
		run: chip({
			key: `@chat:${c.id}`,
			label: c.title,
			icon: <MessageSquareIcon />,
			text: `@${c.title} `,
		}),
	});
	const chatRows = chatList
		.filter(
			(c) =>
				!location.pathname.endsWith(c.id) &&
				c.title.toLowerCase().includes(query),
		)
		.slice(0, 5)
		.map(chatRow);

	const on = new Set(connected.map((a) => a.slug));
	const apps = query
		? found.q === query
			? found.apps
			: []
		: [...connected, ...COMMON.filter((a) => !on.has(a.slug))];
	const write = (name: string) => {
		setDraft(`${draft.slice(0, token?.start ?? draft.length)}${name} `);
		setPlus(false);
		setSearch("");
		focus();
	};
	const tools: Row[] = [
		{
			key: "attach",
			name: "Add photos & files",
			desc: attach ? "Upload from your device" : "Send a message first",
			icon: <PaperclipIcon />,
			section: "Tools",
			run: () => {
				done();
				attach?.();
			},
		},
		{
			key: "web",
			name: "Web search",
			desc: "Look things up on the web",
			icon: <GlobeIcon />,
			section: "Tools",
			run: () => write("/search"),
		},
	];
	const skillRow = (k: Skill): Row => ({
		key: `skill:${k.name}`,
		name: `/${k.name}`,
		desc: k.description,
		icon: <SparklesIcon />,
		section: "Skills",
		run: () => write(`/${k.name}`),
	});
	const slash = (
		key: string,
		desc: string,
		icon: React.ReactNode,
		section: string,
		run: () => void,
	): Row => ({ key, name: key, desc, icon, section, run });
	const used = commandsIn(draft.slice(0, token?.start ?? draft.length));
	const solo = used.some((c) => c.solo);
	const commandRow = (c: Command): Row => ({
		key: c.name,
		name: c.name,
		desc: c.desc,
		icon: c.icon,
		section: c.solo ? "Actions" : "Commands",
		run: () => write(c.name),
	});
	const rows: Row[] =
		kind === "at"
			? [
					...tools.filter((r) => r.name.toLowerCase().includes(query)),
					...chatRows,
					...servers.filter((m) => m.name.includes(query)).map(mcpRow),
					...apps.map(appRow),
				]
			: kind === "slash" && !solo
				? [
						slash(
							"/ask",
							"Ask before changing anything",
							<MessageCircleQuestionIcon />,
							"Modes",
							mode("ask"),
						),
						slash(
							"/plan",
							"Only plan, web reading only",
							<ListChecksIcon />,
							"Modes",
							mode("plan"),
						),
						slash(
							"/full",
							"Act without asking",
							<ZapIcon />,
							"Modes",
							mode("full"),
						),
						...COMMANDS.filter((c) => !c.solo || !used.length).map(commandRow),
						...skills.map(skillRow),
					].filter((r) => r.name.slice(1).toLowerCase().startsWith(query))
				: [];

	const close = () => {
		setPlus(false);
		setSearch("");
		setDismissed(true);
	};
	const removeChip = (key: string) => {
		setChips((cs) => cs.filter((c) => c.key !== key));
		focus();
	};

	function onKeyDown(e: React.KeyboardEvent) {
		if (
			e.key === "Backspace" &&
			!draft &&
			!(plus && search) &&
			chips.length &&
			e.target instanceof HTMLTextAreaElement
		) {
			setChips((cs) => cs.slice(0, -1));
			return true;
		}
		if (!kind) return false;
		if (e.key === "Escape") {
			close();
			return true;
		}
		return rows.length > 0 && nav.current(e);
	}

	const onSearch = (v: string) => {
		if (plus || !token) setSearch(v);
		else setDraft(`${draft.slice(0, token.start)}@${v.replace(/\s+/g, "-")}`);
	};

	return {
		open: !!kind,
		plus,
		chips,
		togglePlus: () => {
			setDismissed(false);
			setSearch("");
			setPlus((p) => {
				if (p) focus();
				return !p;
			});
		},
		onType: () => {
			setDismissed(false);
			setPlus(false);
		},
		onKeyDown,
		compose: (text: string) => chips.map((c) => c.text).join("") + text,
		pickedMcp: () =>
			chips
				.filter((c) => c.key.startsWith("@mcp:"))
				.map((c) => c.key.slice("@mcp:".length)),
		pickedChats: () =>
			chips
				.filter((c) => c.key.startsWith("@chat:"))
				.map((c) => c.key.slice("@chat:".length)),
		clearChips: () => setChips([]),
		chipList: chips.length ? (
			<ul aria-label="Added to this message" className="flex flex-wrap gap-1.5">
				{chips.map((c) => (
					<li
						key={c.key}
						className="flex h-6 animate-[pop-in_180ms_cubic-bezier(0.23,1,0.32,1)_both] items-center gap-1.5 rounded-md border border-primary/25 bg-primary/10 pr-0.5 pl-1.5 text-xs font-medium text-foreground [&_svg]:size-3.5 [&_svg]:text-primary"
					>
						{c.icon}
						{c.label}
						<button
							type="button"
							data-slot="chip-remove"
							aria-label={`Remove ${c.label}`}
							onClick={() => removeChip(c.key)}
							className="flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-primary/15 hover:text-foreground [&_svg]:size-3!"
						>
							<XIcon />
						</button>
					</li>
				))}
			</ul>
		) : null,
		menu: kind ? (
			<MenuList
				rows={rows}
				nav={nav}
				reset={`${kind}:${query}`}
				search={
					kind === "at" ? (
						<label className="relative mx-1 mb-1 flex items-center">
							<SearchIcon className="pointer-events-none absolute left-2 size-3.5 text-muted-foreground" />
							<input
								value={plus ? search : (token?.query ?? "")}
								onChange={(e) => onSearch(e.target.value)}
								onKeyDown={(e) => {
									if (onKeyDown(e)) e.preventDefault();
								}}
								onMouseDown={(e) => e.stopPropagation()}
								// biome-ignore lint/a11y/noAutofocus: the menu was just opened for this
								autoFocus={plus}
								placeholder="Search 1,800+ apps"
								aria-label="Search apps"
								className="h-8 w-full rounded-md border bg-transparent pr-2 pl-7 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
							/>
						</label>
					) : null
				}
				status={
					kind === "at" && query
						? found.loading
							? "Searching…"
							: found.q === query && !found.apps.length
								? `No apps match “${query}”`
								: undefined
						: undefined
				}
				onEnd={more}
				footer={
					kind === "at"
						? "Connected apps first. Search to find any other app"
						: "Type to search commands"
				}
				query={query}
			/>
		) : null,
	};
}
