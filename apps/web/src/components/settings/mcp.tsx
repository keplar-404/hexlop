"use client";
import { BlocksIcon, Trash2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
	clearMcp,
	getMcp,
	type McpServer,
} from "@/components/chat/prompt-sources";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { Empty, Loading, Rows, SectionHead } from "./layout";
import { McpForm } from "./mcp-form";

export function McpSettings() {
	const [servers, setServers] = useState<McpServer[]>();
	const [busy, setBusy] = useState<string>();
	useEffect(() => {
		clearMcp();
		void getMcp().then(setServers);
	}, []);

	async function connect(name: string) {
		setBusy(name);
		const res = await api.api.me.mcp[":name"].connect
			.$post({ param: { name }, json: { returnTo: window.location.pathname } })
			.catch(() => undefined);
		setBusy(undefined);
		const url = res?.ok ? (await res.json()).url : null;
		if (!url) return toast.error("Could not start connecting.");
		window.location.href = url;
	}

	async function remove(name: string) {
		setBusy(name);
		const res = await api.api.me.mcp[":name"]
			.$delete({ param: { name } })
			.catch(() => undefined);
		setBusy(undefined);
		if (!res?.ok) return toast.error("Could not remove the server.");
		clearMcp();
		setServers((s) => s?.filter((x) => x.name !== name));
	}

	return (
		<>
			<SectionHead
				title={
					<>
						Custom connectors{" "}
						<Badge className="border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-400">
							Test mode
						</Badge>
					</>
				}
			>
				Add a remote MCP server (an https:// URL) for an app that isn&apos;t in
				Connected apps. Its tools come from whoever runs it: add only servers
				you trust. Composio connects to it for you; API keys and sign-ins are
				entered on Composio&apos;s page and never pass through this app.
			</SectionHead>
			<McpForm
				busy={!!busy}
				onAdded={(server) => {
					clearMcp();
					setServers((s) => [server, ...(s ?? [])]);
				}}
			/>
			<Rows>
				{servers === undefined && <Loading>Loading…</Loading>}
				{servers?.length === 0 && <Empty>No connectors yet.</Empty>}
				{servers?.map((m) => (
					<div key={m.name} className="flex items-center gap-3 px-4 py-3">
						<BlocksIcon className="size-6 text-muted-foreground" />
						<div className="flex min-w-0 flex-1 flex-col gap-0.5">
							<span className="truncate text-sm font-medium">@{m.name}</span>
							<span className="truncate text-xs text-muted-foreground">
								{m.host}
								{m.auth === "none"
									? ""
									: m.connected
										? " · connected"
										: " · not connected"}
							</span>
						</div>
						{m.auth !== "none" && !m.connected && (
							<Button
								size="sm"
								variant="outline"
								disabled={busy === m.name}
								onClick={() => void connect(m.name)}
							>
								Connect
							</Button>
						)}
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label={`Remove ${m.name}`}
							className="text-muted-foreground hover:text-destructive"
							disabled={busy === m.name}
							onClick={() => void remove(m.name)}
						>
							<Trash2Icon />
						</Button>
					</div>
				))}
			</Rows>
		</>
	);
}
