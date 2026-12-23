"use client";

import {
	LoaderCircleIcon,
	PlugIcon,
	Trash2Icon,
	TriangleAlertIcon,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { Provider } from "@/lib/providers";
import { StatusText } from "./layout";
import { ProviderForm } from "./provider-form";

type Tested = "valid" | "invalid" | "unknown" | "failed";

const NOTE: Record<Exclude<Tested, "valid">, (name: string) => string> = {
	invalid: (n) =>
		`${n} refused this key. Chats with its models will fail until you edit it with a working key.`,
	unknown: (n) =>
		`${n} has no quick key check. Send a message with one of its models to try it.`,
	failed: () => "Could not run the test. Try again.",
};

// One provider: its logo, saved state, Test (does the provider take the key?), Add/Edit and Remove,
// and the form when open. The key itself is never shown.
export function ProviderRow({
	p,
	open,
	busy,
	onOpen,
	onRemove,
	onClose,
	onSaved,
	moved,
	onKey,
}: {
	p: Provider;
	open: boolean;
	busy: boolean;
	onOpen: () => void;
	onRemove: () => void;
	onClose: () => void;
	onSaved: () => void;
	// A key that was pasted into another provider's form.
	moved?: string;
	// Told each pasted key; true when it belongs to another provider and moved there.
	onKey: (key: string) => boolean;
}) {
	const [tested, setTested] = useState<Tested>();
	const [testing, setTesting] = useState(false);
	async function test() {
		setTesting(true);
		const r = await api.api.me.providers[":id"].test
			.$post({ param: { id: p.id } })
			.catch(() => undefined);
		setTesting(false);
		setTested(r?.ok ? (await r.json()).status : "failed");
	}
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
					<StatusText on={!!p.saved} bad={tested === "invalid"}>
						{p.saved
							? tested === "invalid"
								? "Not valid"
								: tested === "valid"
									? `Key ${p.saved.hint} works`
									: `Saved · ${p.saved.hint}`
							: p.id === "custom"
								? "Any OpenAI-compatible https API"
								: p.kind === "azure"
									? "Your deployments"
									: `${p.models} models`}
					</StatusText>
				</div>
				{p.saved && !open && (
					<Button
						variant="ghost"
						size="sm"
						disabled={busy || testing}
						onClick={() => void test()}
					>
						{testing ? <LoaderCircleIcon className="animate-spin" /> : "Test"}
					</Button>
				)}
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
			{p.saved && !open && tested && tested !== "valid" && (
				<p className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
					<TriangleAlertIcon className="mt-px size-3.5 shrink-0" />
					{NOTE[tested](p.name)}
				</p>
			)}
			{open && (
				<ProviderForm
					provider={p}
					moved={moved}
					onKey={onKey}
					onClose={onClose}
					onSaved={() => {
						onSaved();
						// Right away, so a wrong key shows here and not in the next chat.
						if (p.id !== "custom") void test();
					}}
				/>
			)}
		</div>
	);
}
