"use client";

import { ArrowLeftIcon, SearchIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
	Item,
	ItemContent,
	ItemDescription,
	ItemTitle,
} from "@/components/ui/item";
import { api } from "@/lib/api";
import { Rows } from "./layout";

export type App = {
	slug: string;
	name: string;
	logo?: string;
	connected: boolean;
};

type AppDetails = {
	slug: string;
	name: string;
	logo: string | null;
	description: string;
	connected: boolean;
	tools: { slug: string; name: string; description: string }[];
};

// Per page load; the backend caches the same data a day for everyone.
export const details = new Map<string, Promise<AppDetails>>();

function getDetails(slug: string) {
	let p = details.get(slug);
	if (!p) {
		p = api.api.me.apps[":slug"].details
			.$get({ param: { slug } })
			.then(async (r) => {
				if (!r.ok) throw new Error(String(r.status));
				return (await r.json()) as AppDetails;
			});
		details.set(slug, p);
		p.catch(() => details.delete(slug));
	}
	return p;
}

export function AppView({
	slug,
	connected,
	busy,
	onBack,
	onConnect,
	onDisconnect,
}: {
	slug: string;
	connected?: boolean;
	busy: boolean;
	onBack: () => void;
	onConnect: () => void;
	onDisconnect: () => void;
}) {
	const [app, setApp] = useState<AppDetails | null>();
	const [q, setQ] = useState("");
	useEffect(() => {
		void getDetails(slug).then(setApp, () => setApp(null));
	}, [slug]);
	const on = connected ?? app?.connected;
	const needle = q.trim().toLowerCase();
	const tools = app?.tools.filter(
		(t) =>
			!needle ||
			t.name.toLowerCase().includes(needle) ||
			t.slug.toLowerCase().includes(needle) ||
			t.description.toLowerCase().includes(needle),
	);
	return (
		<>
			<Button
				variant="ghost"
				size="sm"
				className="mb-3 self-start"
				onClick={onBack}
			>
				<ArrowLeftIcon />
				All apps
			</Button>
			{app === undefined && (
				<p className="text-sm text-muted-foreground shimmer">Loading app…</p>
			)}
			{app === null && (
				<p className="text-sm text-muted-foreground">
					Could not load this app.
				</p>
			)}
			{app && (
				<>
					<div className="mb-5 flex items-start gap-3 pr-6">
						<span className="flex size-12 shrink-0 items-center justify-center rounded-xl border bg-background">
							{app.logo && (
								// biome-ignore lint/performance/noImgElement: tiny remote logo
								<img src={app.logo} alt="" className="size-7" />
							)}
						</span>
						<div className="flex min-w-0 flex-1 flex-col gap-1">
							<h3 className="font-heading text-lg font-semibold">{app.name}</h3>
							<DialogDescription className="line-clamp-3">
								{app.description || "No description."}
							</DialogDescription>
						</div>
						{on ? (
							<Button
								variant="destructive"
								size="sm"
								disabled={busy}
								onClick={onDisconnect}
							>
								Disconnect
							</Button>
						) : (
							<Button
								variant="outline"
								size="sm"
								disabled={busy}
								onClick={onConnect}
							>
								Connect
							</Button>
						)}
					</div>
					<p className="mb-2 flex items-center gap-2 text-sm font-medium">
						Tools <Badge variant="secondary">{app.tools.length}</Badge>
					</p>
					<div className="relative mb-3">
						<SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
						<Input
							value={q}
							onChange={(e) => setQ(e.target.value)}
							placeholder={`Search ${app.tools.length} tools`}
							aria-label="Search tools"
							className="h-9 pl-8"
						/>
					</div>
					<Rows>
						{tools?.length === 0 && (
							<p className="px-4 py-6 text-center text-sm text-muted-foreground">
								{q ? `No tools match “${q}”.` : "No tools listed for this app."}
							</p>
						)}
						{tools?.map((t) => (
							<Item key={t.slug} size="sm" className="rounded-none border-0">
								<ItemContent>
									<ItemTitle>{t.name}</ItemTitle>
									<ItemDescription>{t.description}</ItemDescription>
								</ItemContent>
							</Item>
						))}
					</Rows>
				</>
			)}
		</>
	);
}
