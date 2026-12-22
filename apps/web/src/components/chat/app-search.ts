import { useEffect, useRef, useState } from "react";
import { type CachedListItem, getCachedList } from "@/lib/chat-cache";
import {
	type App,
	COMMON,
	getMcp,
	getSkills,
	loadConnected,
	type McpServer,
	type Skill,
	searchApps,
} from "./prompt-sources";

// The @ menu's app search: debounced, with more pages as the list scrolls to its end.
function useAppSearch(on: boolean, query: string) {
	const [found, setFound] = useState<{
		q: string;
		apps: App[];
		cursor: number | null;
		loading: boolean;
	}>({ q: "", apps: [], cursor: null, loading: false });
	useEffect(() => {
		if (!on || !query) return;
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
	}, [on, query]);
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
	return { found, more };
}

// What the open menu lists: @ loads apps, servers and chats; / loads skills.
// Apps: connected and common ones, or the search results while typing.
export function useMenuData(kind: string | undefined, query: string) {
	const [connected, setConnected] = useState<App[]>([]);
	const [skills, setSkills] = useState<Skill[]>([]);
	const [servers, setServers] = useState<McpServer[]>([]);
	const [chatList, setChatList] = useState<CachedListItem[]>([]);
	useEffect(() => {
		if (kind === "at") {
			void loadConnected().then(setConnected);
			void getMcp().then(setServers);
			void getCachedList().then((l) => setChatList(l ?? []));
		}
		if (kind === "slash") void getSkills().then(setSkills);
	}, [kind]);
	const { found, more } = useAppSearch(kind === "at", query);
	const on = new Set(connected.map((a) => a.slug));
	const apps = query
		? found.q === query
			? found.apps
			: []
		: [...connected, ...COMMON.filter((a) => !on.has(a.slug))];
	// Under the apps while searching.
	const status =
		kind === "at" && query
			? found.loading
				? "Searching…"
				: found.q === query && !found.apps.length
					? `No apps match “${query}”`
					: undefined
			: undefined;
	return { apps, servers, chats: chatList, skills, status, more };
}
