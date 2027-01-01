"use client";

import { cn } from "cn";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { api } from "@/lib/api";
import { useMemoryBusy } from "@/lib/chat-ui";

import { SectionHead } from "./layout";

// One page of text the assistant works from: read it, change it, save it.
export function SharedPage({
	title,
	about,
	route,
	status,
	empty,
	starter = "",
}: {
	title: string;
	about: string;
	route: (typeof api.api.me)["memory" | "business"];
	status: (saved: string) => string;
	empty: string;
	// Put in when an empty page is edited, so nobody starts from a blank one.
	starter?: string;
}) {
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
		void route.$get().then(async (res) => {
			if (!res.ok) return toast.error(`Could not load ${title.toLowerCase()}.`);
			const { content, max } = await res.json();
			setMax(max);
			setSaved(content);
			setDraft((d) => (editing ? d : content));
		});
	}, [agentBusy]);

	async function save() {
		setSaving(true);
		const res = await route
			.$put({ json: { content: draft } })
			.catch(() => undefined);
		setSaving(false);
		if (!res?.ok)
			return toast.error(`Could not save ${title.toLowerCase()}. Try again.`);
		const { content } = await res.json();
		setSaved(content);
		setDraft(content);
		setEditing(false);
		toast.success("Saved. The assistant uses it from its next reply.");
	}

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<SectionHead
				title={title}
				action={
					!editing && (
						<Button
							variant="outline"
							size="sm"
							disabled={saved === undefined || agentBusy}
							onClick={() => {
								if (!saved) setDraft(starter);
								setEditing(true);
							}}
						>
							Edit
						</Button>
					)
				}
			>
				{about}
			</SectionHead>
			<div className="flex min-h-64 flex-1 flex-col overflow-hidden rounded-xl border bg-card">
				<div className="flex h-10 shrink-0 items-center justify-between border-b px-4 text-xs text-muted-foreground">
					<span role="status">
						{agentBusy
							? "The assistant is updating this…"
							: status(saved ?? "")}
					</span>
					{editing && (
						<span className="tabular-nums">
							{draft.length.toLocaleString()} / {max?.toLocaleString()}
						</span>
					)}
				</div>
				<Textarea
					aria-label={title}
					readOnly={!editing}
					value={saved === undefined ? "Loading…" : draft}
					onChange={(e) => setDraft(e.target.value)}
					placeholder={empty}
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
							disabled={saving || agentBusy || draft === (saved || starter)}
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
