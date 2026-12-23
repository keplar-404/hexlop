"use client";
// A routine's timing as a sentence whose parts can be changed (adapted from Beautiful UI, see
// THIRD_PARTY_NOTICES.md).
import { cn } from "cn";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function Sentence({ children }: { children: React.ReactNode }) {
	return (
		<div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 rounded-xl border bg-muted/30 p-3.5 text-[15px] text-muted-foreground">
			{children}
		</div>
	);
}

// Dashed while nothing is picked yet; one pass of light when a pick lands (globals.css).
export const chip = (picked = true) =>
	cn(
		"relative inline-flex h-7 max-w-full min-w-0 items-center gap-1.5 overflow-hidden rounded-md border px-2 text-sm font-medium text-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
		picked
			? "border-primary/30 bg-primary/15 hover:bg-primary/25 data-popup-open:bg-primary/25"
			: "border-dashed border-muted-foreground/50 hover:bg-muted",
	);

export function ChipMenu({
	label,
	icon,
	value,
	placeholder,
	options,
	onChange,
}: {
	label: string;
	icon?: React.ReactNode;
	value: string;
	placeholder?: string;
	options: { value: string; label: string; icon?: React.ReactNode }[];
	onChange: (value: string) => void;
}) {
	const picked = options.find((o) => o.value === value);
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				aria-label={`${label}: ${picked?.label ?? "not picked"}`}
				className={cn(chip(!!picked), "[&_svg]:size-3.5 [&_svg]:shrink-0")}
			>
				{picked?.icon ?? icon}
				<span
					key={value}
					className="animate-in truncate fade-in slide-in-from-bottom-1 motion-reduce:animate-none"
				>
					{picked?.label ?? placeholder}
				</span>
				{picked && (
					<span
						key={`sheen:${value}`}
						aria-hidden
						className="pointer-events-none absolute inset-0 -translate-x-full animate-[chip-sheen_520ms_ease-out_80ms] bg-linear-to-r from-transparent via-primary/40 to-transparent motion-reduce:hidden"
					/>
				)}
			</DropdownMenuTrigger>
			<DropdownMenuContent className="max-h-72 w-auto max-w-[min(24rem,calc(100vw-2rem))]">
				<DropdownMenuRadioGroup value={value} onValueChange={onChange}>
					{options.map((o) => (
						<DropdownMenuRadioItem key={o.value} value={o.value} closeOnClick>
							{o.icon}
							{o.label}
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
