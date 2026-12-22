"use client";

import { PlugIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Provider } from "@/lib/providers";
import { StatusText } from "./layout";
import { ProviderForm } from "./provider-form";

// One provider: its logo, saved state, Add/Edit and Remove, and the form when open.
export function ProviderRow({
	p,
	open,
	busy,
	onOpen,
	onRemove,
	onClose,
	onSaved,
}: {
	p: Provider;
	open: boolean;
	busy: boolean;
	onOpen: () => void;
	onRemove: () => void;
	onClose: () => void;
	onSaved: () => void;
}) {
	return (
		<div className="flex flex-col gap-3 px-4 py-2.5">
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
					<StatusText on={!!p.saved}>
						{p.saved
							? `Saved · ${p.saved.hint}`
							: p.id === "custom"
								? "Any OpenAI-compatible https API"
								: p.kind === "azure"
									? "Your deployments"
									: `${p.models} models`}
					</StatusText>
				</div>
				{!open && (
					<Button variant="outline" size="sm" disabled={busy} onClick={onOpen}>
						{p.saved ? "Edit" : "Add"}
					</Button>
				)}
				{p.saved && !open && (
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label={`Remove ${p.name}`}
						className="text-muted-foreground hover:text-destructive"
						disabled={busy}
						onClick={onRemove}
					>
						<Trash2Icon />
					</Button>
				)}
			</div>
			{open && (
				<ProviderForm provider={p} onClose={onClose} onSaved={onSaved} />
			)}
		</div>
	);
}
