"use client";

import { cn } from "cn";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { useMemoryBusy } from "@/lib/chat-ui";

import { SectionHead } from "./layout";

export function MemorySettings() {
	const [saved, setSaved] = useState<string>();
	const [draft, setDraft] = useState("");
	const [editing, setEditing] = useState(false);
	const [saving, setSaving] = useState(false);
	const [max, setMax] = useState<number>();
	const agentBusy = useMemoryBusy();

	// Reload after the agent changes memory, so Save starts from it.
	// biome-ignore lint/correctness/useExhaustiveDependencies: reload only when the agent finishes, not on every edit toggle
	useEffect(() => {
		if (agentBusy) return;
		void api.api.me.memory.$get().then(async (res) => {
			if (!res.ok) return toast.error("Could not load memory.");
			const { content, max } = await res.json();
			setMax(max);
			setSaved(content);
			setDraft((d) => (editing ? d : content));
		});
	}, [agentBusy]);

	async function save() {
		setSaving(true);
		const res = await api.api.me.memory
			.$put({ json: { content: draft } })
			.catch(() => undefined);
		setSaving(false);
		if (!res?.ok) return toast.error("Could not save memory. Try again.");
		const { content } = await res.json();
		setSaved(content);
		setDraft(content);
		setEditing(false);
		toast.success("Memory saved. The assistant uses it from its next reply.");
	}

	const facts = saved ? saved.split("\n").filter(Boolean).length : 0;
	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<SectionHead
				title="Memory"
				action={
					!editing && (
						<Button
							variant="outline"
							size="sm"
							disabled={saved === undefined || agentBusy}
							onClick={() => setEditing(true)}
						>
							Edit
						</Button>
					)
				}
			>
				Preferences and facts the assistant has saved about you, one per line.
				It reads this at the start of every reply.
			</SectionHead>
			<div className="flex min-h-64 flex-1 flex-col overflow-hidden rounded-xl border bg-card">
				<div className="flex h-10 shrink-0 items-center justify-between border-b px-4 text-xs text-muted-foreground">
					<span role="status">
						{agentBusy
							? "The assistant is updating memory…"
							: `${facts} ${facts === 1 ? "fact" : "facts"} saved`}
					</span>
					{editing && (
						<span className="tabular-nums">
							{draft.length.toLocaleString()} / {max?.toLocaleString()}
						</span>
					)}
				</div>
				<Textarea
					aria-label="Saved memory"
					readOnly={!editing}
					value={saved === undefined ? "Loading…" : draft}
					onChange={(e) => setDraft(e.target.value)}
					placeholder="Nothing saved yet. Tell the assistant your preferences in a chat, or click Edit to add them here."
					maxLength={max}
					className={cn(
						"min-h-0 flex-1 resize-none rounded-none border-0 [field-sizing:fixed] overflow-y-auto bg-transparent! font-mono text-sm shadow-none focus-visible:ring-0",
						!editing && "text-muted-foreground",
					)}
				/>
				{editing && (
					<div className="flex shrink-0 justify-end gap-2 border-t p-3">
						<Button
							variant="outline"
							size="sm"
							disabled={saving}
							onClick={() => {
								setDraft(saved ?? "");
								setEditing(false);
							}}
						>
							Cancel
						</Button>
						<Button
							size="sm"
							disabled={saving || agentBusy || draft === saved}
							onClick={save}
						>
							{saving ? "Saving…" : "Save"}
						</Button>
					</div>
				)}
			</div>
		</div>
	);
}
