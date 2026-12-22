"use client";
import { BlocksIcon, PlugIcon, Trash2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
	clearMcp,
	getMcp,
	type McpServer,
} from "@/components/chat/prompt-sources";
import {
	Form,
	FormInput,
	type FormValues,
	SubmitButton,
} from "@/components/form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

import { Rows, SectionHead } from "./layout";

const AUTHS = [
	{ id: "none", label: "No sign-in" },
	{ id: "key", label: "API key" },
	{ id: "oauth", label: "Sign in" },
] as const;

export function McpSettings() {
	const [servers, setServers] = useState<McpServer[]>();
	const [auth, setAuth] = useState<McpServer["auth"]>("none");
	const [busy, setBusy] = useState<string>();
	useEffect(() => {
		clearMcp();
		void getMcp().then(setServers);
	}, []);
	const returnTo = () => window.location.pathname;

	async function add(form: FormValues) {
		const res = await api.api.me.mcp
			.$post({
				json: {
					name: form.name.trim(),
					url: form.url.trim(),
					auth,
					...(auth === "key"
						? { header: form.header?.trim() || "Authorization" }
						: {}),
					returnTo: returnTo(),
				},
			})
			.catch(() => undefined);
		const body = (await res?.json().catch(() => ({}))) as
			| { server: McpServer; connectUrl: string | null; reused: boolean }
			| { error?: unknown; fields?: unknown };
		if (!res?.ok || !("server" in body)) {
			const { error, fields } = body as { error?: unknown; fields?: unknown };
			toast.error(
				Array.isArray(fields) && fields.includes("name")
					? "Name: 2–30 lowercase letters, digits or -, starting with a letter."
					: typeof error === "string"
						? error
						: "Could not add the server.",
			);
			return false;
		}
		clearMcp();
		setServers((s) => [body.server, ...(s ?? [])]);
		if (body.reused && body.server.auth !== auth)
			toast.info(
				`This server was already set up with “${AUTHS.find((a) => a.id === body.server.auth)?.label}”, so it uses that.`,
			);
		if (body.connectUrl) window.location.href = body.connectUrl;
		else
			toast.success(
				`“${body.server.name}” added. Use it with @${body.server.name}.`,
			);
	}

	async function connect(name: string) {
		setBusy(name);
		const res = await api.api.me.mcp[":name"].connect
			.$post({ param: { name }, json: { returnTo: returnTo() } })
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
			<Form
				action={add}
				className="mb-4 grid gap-2 rounded-xl border p-4 sm:grid-cols-2"
			>
				<FormInput
					required
					name="name"
					placeholder="Name (e.g. my-docs)"
					aria-label="Name"
				/>
				<FormInput
					required
					type="url"
					name="url"
					placeholder="https://example.com/mcp"
					aria-label="Server URL"
				/>
				<div
					role="radiogroup"
					aria-label="How it connects"
					className="flex gap-1 sm:col-span-2"
				>
					{AUTHS.map((a) => (
						<Button
							key={a.id}
							type="button"
							size="sm"
							role="radio"
							aria-checked={auth === a.id}
							variant={auth === a.id ? "secondary" : "ghost"}
							onClick={() => setAuth(a.id)}
						>
							{a.label}
						</Button>
					))}
				</div>
				{auth === "key" && (
					<div className="flex flex-col gap-2 text-xs text-muted-foreground sm:col-span-2">
						<p>
							You&apos;ll paste your API key on Composio&apos;s secure page
							next.
						</p>
						{/* Most servers read the key as an Authorization Bearer header. */}
						<details>
							<summary className="cursor-pointer select-none">
								Advanced: the server&apos;s docs name a different header
							</summary>
							<label
								htmlFor="mcp-key-header"
								className="mt-2 flex flex-col gap-1.5"
							>
								Header name (e.g. X-API-Key)
								<FormInput
									id="mcp-key-header"
									name="header"
									placeholder="Authorization"
								/>
							</label>
						</details>
					</div>
				)}
				<SubmitButton
					size="sm"
					className="sm:col-span-2"
					disabled={!!busy}
					busy="Adding…"
				>
					<PlugIcon />
					{auth === "none" ? "Add server" : "Add and connect"}
				</SubmitButton>
			</Form>
			<Rows>
				{servers === undefined && (
					<p className="px-4 py-3.5 text-sm text-muted-foreground shimmer">
						Loading…
					</p>
				)}
				{servers?.length === 0 && (
					<p className="px-4 py-6 text-center text-sm text-muted-foreground">
						No connectors yet.
					</p>
				)}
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
