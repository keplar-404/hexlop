"use client";

import { BlocksIcon } from "lucide-react";
import { api } from "@/lib/api";
import { dropApps, saveApps, savedApps } from "@/lib/apps-store";

export type App = {
	slug: string;
	name: string;
	logo?: string;
	connected: boolean;
};

export type Row = {
	key: string;
	name: string;
	desc: string;
	icon: React.ReactNode;
	run: () => void;
	section: string;
	app?: App;
};

export const logoOf = (slug: string) =>
	`https://logos.composio.dev/api/${slug}`;

export const COMMON: App[] = [
	["gmail", "Gmail"],
	["googlecalendar", "Google Calendar"],
	["googledrive", "Google Drive"],
	["googlesheets", "Google Sheets"],
	["googledocs", "Google Docs"],
	["slack", "Slack"],
	["notion", "Notion"],
	["github", "GitHub"],
	["linear", "Linear"],
	["outlook", "Outlook"],
].map(([slug, name]) => ({
	slug,
	name,
	logo: logoOf(slug),
	connected: false,
}));

type AppsQuery = { q?: string; cursor?: number; status?: "all" | "connected" };

type AppsPage = { connected: App[]; apps: App[]; cursor: number | null };

const pages = new Map<string, Promise<AppsPage>>();

export const clearApps = () => {
	pages.clear();
	dropApps();
};

export function getApps(
	{ q, cursor, status }: AppsQuery = {},
	refresh = false,
): Promise<AppsPage> {
	const key = JSON.stringify([
		q?.trim().toLowerCase() ?? "",
		cursor ?? 0,
		status ?? "all",
	]);
	if (refresh) clearApps();
	const saved = savedApps<AppsPage>(key);
	let page = pages.get(key) ?? (saved && Promise.resolve(saved));
	if (!page) {
		page = api.api.me.apps.all
			.$get({
				query: {
					...(q?.trim() ? { q: q.trim() } : {}),
					...(cursor ? { cursor: String(cursor) } : {}),
					...(status ? { status } : {}),
					...(refresh ? { refresh: "1" as const } : {}),
				},
			})
			.then(async (r) => {
				if (!r.ok) throw new Error(String(r.status));
				const p = (await r.json()) as AppsPage;
				saveApps(key, p);
				return p;
			});
		pages.set(key, page);
		page.catch(() => pages.delete(key));
	}
	return page;
}

export type Skill = { name: string; description: string };

let skillList: Promise<Skill[]> | undefined;

export const clearSkills = () => {
	skillList = undefined;
};

export const skillNames = new Set<string>();

export const getSkills = () => {
	skillList ??= api.api.me.skills
		.$get()
		.then(async (r) => (r.ok ? (await r.json()).skills : []))
		.then((list: Skill[]) => {
			for (const k of list) skillNames.add(`/${k.name}`.toLowerCase());
			return list;
		})
		.catch(() => []);
	return skillList;
};

export type McpServer = {
	name: string;
	host: string;
	auth: "none" | "key" | "oauth";
	connected: boolean;
};

let mcpList: Promise<McpServer[]> | undefined;

export const clearMcp = () => {
	mcpList = undefined;
};

export const getMcp = () => {
	mcpList ??= api.api.me.mcp
		.$get()
		.then(async (r) => (r.ok ? (await r.json()).servers : []))
		.catch(() => []);
	return mcpList;
};

export const loadConnected = () =>
	getApps()
		.then((p) => p.connected)
		.catch(() => [] as App[]);

export const searchApps = (q: string, cursor?: number) =>
	getApps({ q, cursor }).then(({ apps, cursor }) => ({ apps, cursor }));

export const appIcon = (a: Pick<App, "logo">) =>
	a.logo ? (
		// biome-ignore lint/performance/noImgElement: tiny remote app logo
		<img src={a.logo} alt="" loading="lazy" className="size-4 rounded-sm" />
	) : (
		<BlocksIcon />
	);
