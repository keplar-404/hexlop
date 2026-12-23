"use client";

import { useState } from "react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

type Prop = {
	type?: string;
	title?: string;
	description?: string;
	enum?: string[];
	default?: unknown;
};

export type Event = {
	slug: string;
	name: string;
	config: { properties?: Record<string, Prop>; required?: string[] };
};

// An event setting with fixed values (an enum or a yes/no); the hidden input carries it into the form.
export function Pick({
	label,
	name,
	initial,
	options,
	description,
}: {
	label: string;
	name: string;
	initial: string;
	options: string[];
	description?: string;
}) {
	const [value, setValue] = useState(initial);
	return (
		<Field>
			<FieldLabel>{label}</FieldLabel>
			<ToggleGroup
				aria-label={label}
				variant="outline"
				size="sm"
				className="grid w-full grid-cols-2 sm:grid-cols-3"
				value={[value]}
				onValueChange={(v: string[]) => v[0] && setValue(v[0])}
			>
				{options.map((o) => (
					<ToggleGroupItem
						key={o}
						value={o}
						className="justify-start truncate font-normal aria-pressed:border-primary aria-pressed:bg-primary/15"
					>
						<span className="truncate">{o}</span>
					</ToggleGroupItem>
				))}
			</ToggleGroup>
			<input type="hidden" name={name} value={value} />
			{description && (
				<FieldDescription className="line-clamp-2" title={description}>
					{description}
				</FieldDescription>
			)}
		</Field>
	);
}

export const logo = (src?: string) =>
	src ? (
		// biome-ignore lint/performance/noImgElement: tiny remote app logo
		<img src={src} alt="" loading="lazy" className="size-4 rounded-sm" />
	) : undefined;
