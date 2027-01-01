"use client";

import { Trash2Icon } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export type Rec = {
	id: string;
	kind: string;
	name: string;
	status: string | null;
	due: string | null;
	details: Record<string, string>;
};

export function RecordRow({ r, onDelete }: { r: Rec; onDelete: () => void }) {
	const [asking, setAsking] = useState(false);
	const details = Object.entries(r.details);
	return (
		<div className="flex items-start gap-3 px-4 py-3">
			<div className="flex min-w-0 flex-1 flex-col gap-1">
				<div className="flex flex-wrap items-center gap-2">
					<span className="min-w-0 truncate text-sm font-medium">{r.name}</span>
					<span className="text-xs text-muted-foreground capitalize">
						{r.kind}
					</span>
					{r.status && <Badge variant="secondary">{r.status}</Badge>}
					{r.due && <Badge variant="outline">Due {r.due}</Badge>}
				</div>
				{details.length > 0 && (
					<dl className="flex flex-col gap-0.5 text-xs text-muted-foreground">
						{details.map(([name, value]) => (
							<div key={name} className="flex gap-1.5">
								<dt className="shrink-0 capitalize">
									{name.replaceAll("_", " ")}:
								</dt>
								<dd className="min-w-0 break-words text-foreground">{value}</dd>
							</div>
						))}
					</dl>
				)}
			</div>
			{asking ? (
				<Button size="sm" variant="destructive" onClick={onDelete}>
					Delete for good
				</Button>
			) : (
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label={`Delete ${r.name}`}
					className="text-muted-foreground hover:text-destructive"
					onClick={() => setAsking(true)}
				>
					<Trash2Icon />
				</Button>
			)}
		</div>
	);
}
