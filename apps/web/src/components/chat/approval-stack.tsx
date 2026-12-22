"use client";

import { cn } from "cn";
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export type StackItem = { key: string; label: string; node: React.ReactNode };

// Where a waiting card sits behind the front one: peeking out, or fanned up when pointed at.
const slot = (depth: number, fanned: boolean) =>
	fanned
		? `translateY(${depth === 0 ? -34 : -62}px) rotate(${depth === 0 ? -1.6 : 1.8}deg) scale(${depth === 0 ? 0.97 : 0.94})`
		: `translateY(${-(depth + 1) * 7}px) scale(${1 - (depth + 1) * 0.04}, 1)`;

// Everything a chat waits on (approvals, routine drafts, sign-ins), as one stack: the first in
// front, the rest peeking out behind. Pointing at the top edge fans them; clicking one brings it
// forward. "Not now" sends the front card to the back; fold turns the stack into a pill.
export function ApprovalStack({ items }: { items: StackItem[] }) {
	const [order, setOrder] = useState<string[]>([]);
	const [fanned, setFanned] = useState(false);
	const [folded, setFolded] = useState(false);
	// The user's order wins; new items join at the back, answered ones drop out.
	const keys = items.map((i) => i.key);
	const sorted = [
		...order.filter((k) => keys.includes(k)),
		...keys.filter((k) => !order.includes(k)),
	];
	const byKey = new Map(items.map((i) => [i.key, i]));
	const front = byKey.get(sorted[0] ?? "");
	if (!front) return null;
	const n = sorted.length;
	const behind = sorted
		.slice(1, 3)
		.flatMap((k) => byKey.get(k) ?? [])
		.reverse();
	const toFront = (k: string) => {
		setOrder([k, ...sorted.filter((x) => x !== k)]);
		setFanned(false);
	};
	if (folded)
		return (
			<button
				type="button"
				onClick={() => setFolded(false)}
				className="inline-flex w-max items-center gap-2 self-start rounded-full border bg-card py-1.5 pr-3.5 pl-2 text-sm font-medium shadow-xs hover:bg-accent"
			>
				<span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground tabular-nums">
					{n}
				</span>
				{n === 1 ? "1 waiting for you" : `${n} waiting for you`}
				<ChevronUpIcon className="size-4 text-muted-foreground" />
			</button>
		);
	return (
		<div
			className={cn("relative isolate", n > 1 && "pt-4")}
			onPointerLeave={() => setFanned(false)}
		>
			{behind.map((b) => {
				const depth = sorted.indexOf(b.key) - 1;
				return (
					<button
						key={b.key}
						type="button"
						aria-label={`Bring forward: ${b.label}`}
						onClick={() => toFront(b.key)}
						onPointerEnter={() => setFanned(true)}
						className="absolute inset-x-0 top-4 bottom-8 origin-bottom overflow-hidden rounded-xl border bg-card px-3.5 pt-2 text-left shadow-sm transition-transform duration-200 ease-out hover:bg-accent"
						style={{ zIndex: -1 - depth, transform: slot(depth, fanned) }}
					>
						<span
							className={cn(
								"block truncate text-xs text-muted-foreground transition-opacity",
								fanned ? "opacity-100" : "opacity-0",
							)}
						>
							{b.label}
						</span>
					</button>
				);
			})}
			<div
				onPointerMove={(e) => {
					const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
					if (y < 12) setFanned(true);
					else if (y > 28) setFanned(false);
				}}
			>
				<div
					key={front.key}
					className="animate-in fade-in-0 slide-in-from-top-2 duration-300"
				>
					{front.node}
				</div>
				{n > 1 && (
					<div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
						<span className="mr-auto pl-1 tabular-nums">
							1 of {n} waiting · point at the top edge to see the rest
						</span>
						<Button
							size="sm"
							variant="ghost"
							onClick={() => setOrder([...sorted.slice(1), sorted[0] ?? ""])}
						>
							Not now
						</Button>
						<Button
							size="icon-sm"
							variant="ghost"
							aria-label="Fold"
							onClick={() => setFolded(true)}
						>
							<ChevronDownIcon />
						</Button>
					</div>
				)}
			</div>
		</div>
	);
}
