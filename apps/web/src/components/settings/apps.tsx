"use client";

import { RefreshCwIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { clearApps, getApps } from "@/components/chat/prompt-sources";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { connectApp } from "@/lib/connect-app";
import { type App, details } from "./app-details";
import { AppFilter, type Status } from "./app-filter";
import { AppRow } from "./app-row";
import { AppView } from "./app-view";
import { Empty, Loading, Rows, SearchBox, SectionHead } from "./layout";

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
		if (await connectApp(slug)) return;
		setBusy(undefined);
		toast.error("Could not start connecting.");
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
				<SearchBox
					value={q}
					onChange={setQ}
					placeholder="Search 1,800+ apps"
					label="Search apps"
					className="relative min-w-48 flex-1"
				/>
				<AppFilter value={status} onChange={setStatus} connected={connected} />
			</div>
			<Rows>
				{apps === undefined && <Loading>Loading apps…</Loading>}
				{apps?.length === 0 && <Empty>{empty}</Empty>}
				{apps?.map((app) => (
					<AppRow
						key={app.slug}
						app={app}
						busy={busy === app.slug}
						onOpen={() => setOpen(app.slug)}
						onConnect={() => void connect(app.slug)}
						onDisconnect={() => void disconnect(app.slug)}
					/>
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
