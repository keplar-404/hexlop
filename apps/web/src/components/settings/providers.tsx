"use client";

import { cn } from "cn";
import { PlugIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { changeProviders, getProviders, type Provider } from "@/lib/providers";

import { Rows, SectionHead } from "./layout";
import { ProviderForm } from "./provider-form";

// AI providers section: secrets are never sent back.
export function ProvidersSettings() {
	const [list, setList] = useState<Provider[]>();
	const [q, setQ] = useState("");
	const [open, setOpen] = useState<string>();
	const [busy, setBusy] = useState<string>();

	const load = () => void getProviders().then((s) => setList(s.providers));
	useEffect(load, []);

	async function remove(p: Provider) {
		setBusy(p.id);
		const res = await api.api.me.providers[":id"]
			.$delete({ param: { id: p.id } })
			.catch(() => undefined);
		setBusy(undefined);
		if (!res?.ok) return toast.error("Could not remove it.");
		changeProviders();
		load();
	}

	const term = q.trim().toLowerCase();
	const shown = list
		?.filter((p) => p.name.toLowerCase().includes(term))
		.sort(
			(a, b) =>
				Number(!!b.saved) - Number(!!a.saved) ||
				Number(a.id === "custom") - Number(b.id === "custom"),
		);
	return (
		<>
			<SectionHead title="Model providers">
				Use models from your own AI provider accounts, billed to you. Add a key
				and that provider's models appear in the chat's model picker. Keys are
				stored encrypted and never shown again.
			</SectionHead>
			<div className="relative mb-3">
				<SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
				<Input
					value={q}
					onChange={(e) => setQ(e.target.value)}
					placeholder={`Search ${list?.length ?? ""} providers`}
					aria-label="Search providers"
					className="h-9 pl-8"
				/>
			</div>
			<Rows>
				{shown === undefined && (
					<p className="px-4 py-3.5 text-sm text-muted-foreground shimmer">
						Loading providers…
					</p>
				)}
				{shown?.length === 0 && (
					<p className="px-4 py-6 text-center text-sm text-muted-foreground">
						No providers match “{q}”.
					</p>
				)}
				{shown?.map((p) => (
					<div key={p.id} className="flex flex-col gap-3 px-4 py-2.5">
						<div className="flex items-center gap-3">
							<span className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-background">
								{p.kind === "custom" ? (
									<PlugIcon className="size-4 text-muted-foreground" />
								) : (
									// biome-ignore lint/performance/noImgElement: tiny remote logo
									<img
										src={`https://models.dev/logos/${p.id}.svg`}
										alt=""
										loading="lazy"
										className="size-5 dark:invert"
										onError={(e) => {
											e.currentTarget.style.visibility = "hidden";
										}}
									/>
								)}
							</span>
							<div className="flex min-w-0 flex-1 flex-col">
								<span className="truncate text-sm font-medium">{p.name}</span>
								<span
									className={cn(
										"flex items-center gap-1.5 text-xs",
										p.saved
											? "text-emerald-600 dark:text-emerald-400"
											: "text-muted-foreground",
									)}
								>
									{p.saved && (
										<span className="size-1.5 rounded-full bg-current" />
									)}
									{p.saved
										? `Saved · ${p.saved.hint}`
										: p.id === "custom"
											? "Any OpenAI-compatible https API"
											: p.kind === "azure"
												? "Your deployments"
												: `${p.models} models`}
								</span>
							</div>
							{open !== p.id && (
								<Button
									variant="outline"
									size="sm"
									disabled={busy === p.id}
									onClick={() => setOpen(p.id)}
								>
									{p.saved ? "Edit" : "Add"}
								</Button>
							)}
							{p.saved && open !== p.id && (
								<Button
									variant="ghost"
									size="icon-sm"
									aria-label={`Remove ${p.name}`}
									className="text-muted-foreground hover:text-destructive"
									disabled={busy === p.id}
									onClick={() => void remove(p)}
								>
									<Trash2Icon />
								</Button>
							)}
						</div>
						{open === p.id && (
							<ProviderForm
								provider={p}
								onClose={() => setOpen(undefined)}
								onSaved={() => {
									setOpen(undefined);
									changeProviders();
									load();
								}}
							/>
						)}
					</div>
				))}
			</Rows>
		</>
	);
}
