"use client";
import { PlugIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { McpServer } from "@/components/chat/prompt-sources";
import {
	Form,
	FormInput,
	type FormValues,
	SubmitButton,
} from "@/components/form";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

const AUTHS = [
	{ id: "none", label: "No sign-in" },
	{ id: "key", label: "API key" },
	{ id: "oauth", label: "Sign in" },
] as const;

// Add a remote MCP server: name, URL, how it signs in. Sends the user on to connect when it needs a sign-in.
export function McpForm({
	busy,
	onAdded,
}: {
	busy: boolean;
	onAdded: (server: McpServer) => void;
}) {
	const [auth, setAuth] = useState<McpServer["auth"]>("none");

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
					returnTo: window.location.pathname,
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
					: Array.isArray(fields) && fields.includes("header")
						? "Header name: only letters and -, no spaces (like X-API-Key). Your key goes on Composio's page next."
						: typeof error === "string"
							? error
							: "Could not add the server.",
			);
			return false;
		}
		onAdded(body.server);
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

	return (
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
						You&apos;ll paste your API key on Composio&apos;s secure page next.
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
				disabled={busy}
				busy="Adding…"
			>
				<PlugIcon />
				{auth === "none" ? "Add server" : "Add and connect"}
			</SubmitButton>
		</Form>
	);
}
