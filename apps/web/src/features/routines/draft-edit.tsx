"use client";

import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import type { Approval } from "./draft-actions";

// The texts that will really be sent, each in its own box: recipient, subject, body, caption…
export function DraftEdit({
	texts,
	edits,
	onEdit,
}: {
	texts: Approval["texts"];
	edits: Record<string, string>;
	onEdit: (edits: Record<string, string>) => void;
}) {
	return (
		<div className="flex max-h-[50vh] flex-col gap-3 overflow-auto p-1">
			{texts.map(({ name, value }) => (
				<Field key={name}>
					<FieldLabel htmlFor={`draft-${name}`} className="capitalize">
						{name.replaceAll("_", " ")}
					</FieldLabel>
					<Textarea
						id={`draft-${name}`}
						rows={1}
						value={edits[name] ?? value}
						onChange={(e) => onEdit({ ...edits, [name]: e.target.value })}
					/>
				</Field>
			))}
		</div>
	);
}
