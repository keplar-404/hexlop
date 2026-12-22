"use client";

import { BrainIcon, EyeIcon, WandSparklesIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { ProviderLogo } from "./provider-logo";

export type Cap = "vision" | "reasoning" | "edits";

export type Row = {
	id: string;
	name: string;
	note: string;
	// Rail group: a maker for our models, `byok:<provider>` for the user's key.
	group: string;
	logo: string;
	cost?: string;
	caps: Cap[];
};

const CAPS: Record<Cap, { icon: typeof EyeIcon; label: string; tint: string }> =
	{
		vision: {
			icon: EyeIcon,
			label: "Reads images",
			tint: "text-emerald-400 bg-emerald-400/10",
		},
		reasoning: {
			icon: BrainIcon,
			label: "Reasons before answering",
			tint: "text-violet-400 bg-violet-400/10",
		},
		edits: {
			icon: WandSparklesIcon,
			label: "Edits images too",
			tint: "text-sky-400 bg-sky-400/10",
		},
	};

// One model in a picker: logo, name, a Free badge, the whole note (it wraps) and capability marks.
export function PickerRow({
	r,
	on,
	onChoose,
	onKeyDown,
}: {
	r: Row;
	on: boolean;
	onChoose: () => void;
	onKeyDown: (ev: React.KeyboardEvent) => void;
}) {
	return (
		<button
			type="button"
			data-model
			aria-pressed={on}
			title={r.note ? `${r.name}: ${r.note}` : r.name}
			onClick={onChoose}
			onKeyDown={onKeyDown}
			className={cn(
				"group/row flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left outline-none transition-colors focus-visible:bg-foreground/5",
				on ? "bg-foreground/[0.07]" : "hover:bg-foreground/5",
			)}
		>
			<span className="grid size-5 shrink-0 place-items-center [&_img]:size-4">
				<ProviderLogo provider={r.logo} />
			</span>
			<span className="min-w-0 flex-1">
				<span className="flex items-center gap-1.5">
					<span
						className={cn(
							"truncate text-sm font-semibold",
							!on && "text-foreground/90",
						)}
					>
						{r.name}
					</span>
					{r.cost && (
						<span className="shrink-0 text-[11px] font-medium text-emerald-400/80">
							{r.cost}
						</span>
					)}
					{on && (
						<span
							aria-hidden
							className="size-1.5 shrink-0 rounded-full bg-primary"
						/>
					)}
				</span>
				{r.note && (
					<span className="block text-xs text-pretty text-muted-foreground">
						{r.note}
					</span>
				)}
			</span>
			<span className="flex shrink-0 gap-1">
				{r.caps.map((c) => {
					const C = CAPS[c];
					return (
						<span
							key={c}
							title={C.label}
							className={cn(
								"grid size-6 place-items-center rounded-md",
								C.tint,
							)}
						>
							<C.icon className="size-3.5" />
							<span className="sr-only">{C.label}</span>
						</span>
					);
				})}
			</span>
		</button>
	);
}

// Up/down walks a picker's rows; up from the first row goes back to search.
export function walkRows(
	ev: React.KeyboardEvent,
	search: HTMLInputElement | null,
) {
	if (ev.key !== "ArrowDown" && ev.key !== "ArrowUp") return;
	const list = [
		...(ev.currentTarget
			.closest("[data-picker]")
			?.querySelectorAll<HTMLButtonElement>("[data-model]") ?? []),
	];
	const at = list.indexOf(document.activeElement as HTMLButtonElement);
	ev.preventDefault();
	const next =
		ev.key === "ArrowDown"
			? list[Math.min(at + 1, list.length - 1)]
			: list[at - 1];
	(next ?? search)?.focus();
}
