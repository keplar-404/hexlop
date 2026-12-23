"use client";

import { SearchIcon } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { InputGroupButton } from "@/components/ui/input-group";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { PickerRail } from "./picker-rail";
import { PickerRow, type Row, walkRows } from "./picker-row";

export function Picker({
	rows,
	value,
	onChange,
	label,
	trigger,
	search,
	footer,
}: {
	rows: Row[];
	value: string;
	onChange: (v: string) => void;
	label: string;
	trigger: ReactNode;
	search: string;
	// Gets `close`, so a choice made there (reasoning) can end the pick.
	footer?: (close: () => void) => ReactNode;
}) {
	const [open, setOpen] = useState(false);
	const [group, setGroup] = useState<string | null>(null);
	const [query, setQuery] = useState("");
	const input = useRef<HTMLInputElement>(null);
	const groups = [...new Set(rows.map((r) => r.group))];
	// Short lists have no rail, so they show whole; long ones show one maker at a time.
	// Your-key models always get the rail, so they never mix with ours.
	const railed =
		groups.length > 1 &&
		(rows.length > 8 || groups.some((g) => g.startsWith("byok:")));
	const groupOf = (id: string) =>
		rows.find((r) => r.id === id)?.group ?? groups[0] ?? null;
	const q = query.trim().toLowerCase();
	const shown = rows.filter(
		(r) =>
			// Search looks across every maker; otherwise only the picked one.
			(!railed || q !== "" || r.group === group) &&
			`${r.name} ${r.group} ${r.note}`.toLowerCase().includes(q),
	);
	const choose = (id: string) => {
		onChange(id);
		// A model that reasons stays open for its reasoning choice; any other closes.
		const reasons = rows.find((r) => r.id === id)?.caps.includes("reasoning");
		if (!(footer && reasons)) setOpen(false);
	};
	const walk = (ev: React.KeyboardEvent) => walkRows(ev, input.current);
	return (
		<Popover
			open={open}
			onOpenChange={(o) => {
				setOpen(o);
				if (o) {
					setGroup(groupOf(value));
					setQuery("");
				}
			}}
		>
			<PopoverTrigger
				render={
					<InputGroupButton
						size="sm"
						variant="outline"
						aria-label={label}
						// The name gives way on a phone, never the icon: Send must stay on screen.
						className="min-w-9 shrink"
					/>
				}
			>
				{trigger}
			</PopoverTrigger>
			<PopoverContent
				data-picker
				align="start"
				side="top"
				sideOffset={8}
				initialFocus={input}
				className="max-h-[min(32rem,70dvh)] w-[min(29rem,calc(100vw-1rem))] gap-0 overflow-hidden rounded-xl bg-popover/95 p-0 shadow-2xl backdrop-blur-md"
			>
				<label className="flex shrink-0 items-center gap-2.5 border-b px-3.5 text-muted-foreground">
					<SearchIcon className="size-4 shrink-0" />
					<input
						ref={input}
						value={query}
						onChange={(ev) => setQuery(ev.target.value)}
						onKeyDown={(ev) => {
							if (ev.key === "Enter" && shown[0]) {
								ev.preventDefault();
								choose(shown[0].id);
							}
							walk(ev);
						}}
						placeholder={search}
						aria-label={search}
						className="h-11 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
					/>
				</label>

				<div className="flex min-h-0 flex-1">
					{railed && (
						<PickerRail groups={groups} group={group} onPick={setGroup} />
					)}

					<div
						key={group ?? "all"}
						className="min-w-0 flex-1 scroll-fade-y scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent overflow-y-auto overscroll-contain p-1.5"
					>
						{shown.length === 0 && (
							<p className="px-3 py-10 text-center text-sm text-muted-foreground">
								{rows.length
									? `Nothing matches “${query}”.`
									: "Loading models…"}
							</p>
						)}
						{shown.map((r) => (
							<PickerRow
								key={r.id}
								r={r}
								on={r.id === value}
								onChoose={() => choose(r.id)}
								onKeyDown={walk}
							/>
						))}
					</div>
				</div>
				{footer?.(() => setOpen(false))}
			</PopoverContent>
		</Popover>
	);
}
