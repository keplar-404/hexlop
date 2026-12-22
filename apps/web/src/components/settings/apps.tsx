"use client";

import { cn } from "cn";
import { ArrowLeftIcon, RefreshCwIcon, SearchIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { clearApps, getApps } from "@/components/chat/prompt-menu";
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

import { Rows, SectionHead } from "./layout";

type App = { slug: string; name: string; logo?: string; connected: boolean };
type Status = "all" | "connected";
const STATUSES: { id: Status; label: string }[] = [
	{ id: "all", label: "All" },
	{ id: "connected", label: "Connected" },
];

type AppDetails = {
	slug: string;
	name: string;
	logo: string | null;
	description: string;
	connected: boolean;
	tools: { slug: string; name: string; description: string }[];
};
// Per page load; the backend caches the same data a day for everyone.
const details = new Map<string, Promise<AppDetails>>();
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

function AppView({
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

export function AppsSettings() {
	const [q, setQ] = useState("");
	const [status, setStatus] = useState<Status>("all");
	const [apps, setApps] = useState<App[]>();
	const [connected, setConnected] = useState<number>();
	const [cursor, setCursor] = useState<number | null>(null);
	const [busy, setBusy] = useState<string>();
	const [open, setOpen] = useState<string>();
	const latest = useRef(0);

	async function load(next?: number, refresh = false) {
		const n = ++latest.current;
		const page = await getApps({ q, cursor: next, status }, refresh).catch(
			(e: Error) => e,
		);
		if (n !== latest.current) return;
		if (page instanceof Error)
			return toast.error(
				page.message === "429"
					? "Too many requests. Try again in a minute."
					: "Could not load apps.",
			);
		setApps((a) => (next ? [...(a ?? []), ...page.apps] : page.apps));
		setConnected(page.connected.length);
		setCursor(page.cursor);
	}
	// biome-ignore lint/correctness/useExhaustiveDependencies: reload when the search or filter changes
	useEffect(() => {
		const t = setTimeout(() => void load(), q ? 250 : 0);
		return () => clearTimeout(t);
	}, [q, status]);

	async function connect(slug: string) {
		setBusy(slug);
		const res = await api.api.me.apps[":slug"].connect
			.$post({ param: { slug }, json: { returnTo: window.location.pathname } })
			.catch(() => undefined);
		setBusy(undefined);
		const url = res?.ok ? (await res.json()).url : null;
		if (!url) return toast.error("Could not start connecting.");
		window.location.href = url;
	}

	async function disconnect(slug: string) {
		setBusy(slug);
		const res = await api.api.me.apps[":slug"]
			.$delete({ param: { slug } })
			.catch(() => undefined);
		setBusy(undefined);
		if (!res?.ok)
			return toast.error(
				res?.status === 429
					? "Too many changes. Try again in a minute."
					: "Could not disconnect.",
			);
		clearApps();
		details.delete(slug);
		setConnected((n) => (n ? n - 1 : n));
		setApps((a) =>
			status === "connected"
				? a?.filter((x) => x.slug !== slug)
				: a?.map((x) => (x.slug === slug ? { ...x, connected: false } : x)),
		);
	}

	const empty =
		status === "connected" && !q
			? "No apps connected yet."
			: q
				? `No apps match “${q}”.`
				: "No apps here.";
	if (open)
		return (
			<AppView
				slug={open}
				connected={apps?.find((a) => a.slug === open)?.connected}
				busy={busy === open}
				onBack={() => setOpen(undefined)}
				onConnect={() => void connect(open)}
				onDisconnect={() => void disconnect(open)}
			/>
		);
	return (
		<>
			<SectionHead
				title="Connected apps"
				action={
					<Button
						variant="outline"
						size="sm"
						onClick={() => void load(undefined, true)}
					>
						<RefreshCwIcon />
						Refresh
					</Button>
				}
			>
				Apps the assistant can use for you. You can also connect one when the
				assistant asks in a chat.
			</SectionHead>
			<div className="mb-3 flex flex-wrap items-center gap-2">
				<div className="relative min-w-48 flex-1">
					<SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
					<Input
						value={q}
						onChange={(e) => setQ(e.target.value)}
						placeholder="Search 1,800+ apps"
						aria-label="Search apps"
						className="h-9 pl-8"
					/>
				</div>
				<div
					role="radiogroup"
					aria-label="Show"
					className="flex h-9 items-center gap-0.5 rounded-lg border bg-muted/40 p-0.5"
				>
					{STATUSES.map((s) => (
						// biome-ignore lint/a11y/useSemanticElements: a segmented control
						<button
							key={s.id}
							type="button"
							role="radio"
							aria-checked={status === s.id}
							onClick={() => setStatus(s.id)}
							className={cn(
								"h-full rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground",
								status === s.id &&
									"bg-background text-foreground shadow-xs ring-1 ring-border",
							)}
						>
							{s.label}
							{s.id === "connected" && connected !== undefined && (
								<span className="ml-1.5 rounded-full bg-primary/15 px-1.5 text-[10px] text-primary tabular-nums">
									{connected}
								</span>
							)}
						</button>
					))}
				</div>
			</div>
			<Rows>
				{apps === undefined && (
					<p className="px-4 py-3.5 text-sm text-muted-foreground shimmer">
						Loading apps…
					</p>
				)}
				{apps?.length === 0 && (
					<p className="px-4 py-6 text-center text-sm text-muted-foreground">
						{empty}
					</p>
				)}
				{apps?.map((app) => (
					<div key={app.slug} className="flex items-center gap-3 px-4 py-2.5">
						<button
							type="button"
							onClick={() => setOpen(app.slug)}
							aria-label={`${app.name} details`}
							className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							<span className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-background">
								{/* biome-ignore lint/performance/noImgElement: tiny remote logo */}
								<img src={app.logo} alt="" loading="lazy" className="size-5" />
							</span>
							<div className="flex min-w-0 flex-1 flex-col">
								<span className="truncate text-sm font-medium">{app.name}</span>
								<span
									className={cn(
										"flex items-center gap-1.5 text-xs",
										app.connected
											? "text-emerald-600 dark:text-emerald-400"
											: "text-muted-foreground",
									)}
								>
									{app.connected && (
										<span className="size-1.5 rounded-full bg-current" />
									)}
									{app.connected ? "Connected" : "Not connected"}
								</span>
							</div>
						</button>
						{app.connected ? (
							<Button
								variant="ghost"
								size="sm"
								className="text-muted-foreground hover:text-destructive"
								disabled={busy === app.slug}
								onClick={() => void disconnect(app.slug)}
							>
								Disconnect
							</Button>
						) : (
							<Button
								variant="outline"
								size="sm"
								disabled={busy === app.slug}
								onClick={() => void connect(app.slug)}
							>
								Connect
							</Button>
						)}
					</div>
				))}
			</Rows>
			{cursor !== null && (
				<Button
					variant="ghost"
					className="mt-3 self-center"
					onClick={() => void load(cursor)}
				>
					Show more apps
				</Button>
			)}
		</>
	);
}
