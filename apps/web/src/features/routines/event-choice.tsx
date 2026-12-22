"use client";

import { useId, useState } from "react";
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

const pressed = "aria-pressed:border-primary aria-pressed:bg-primary/15";

// One pick from a list; the hidden input carries it into the form (required blocks submit when empty).
export function Choice({
	label,
	name,
	value,
	onChange,
	options,
	description,
	required,
	vertical,
}: {
	label: string;
	name?: string;
	value: string;
	onChange: (v: string) => void;
	options: { value: string; label: string; icon?: React.ReactNode }[];
	description?: string;
	required?: boolean;
	vertical?: boolean;
}) {
	const id = useId();
	return (
		<Field>
			<FieldLabel htmlFor={id}>{label}</FieldLabel>
			<ToggleGroup
				variant="outline"
				size="sm"
				orientation={vertical ? "vertical" : "horizontal"}
				className={
					vertical
						? "max-h-60 w-full overflow-y-auto"
						: "grid w-full grid-cols-2 sm:grid-cols-3"
				}
				value={value ? [value] : []}
				onValueChange={(v: string[]) => v[0] && onChange(v[0])}
			>
				{options.map((o) => (
					<ToggleGroupItem
						key={o.value}
						value={o.value}
						className={`justify-start truncate font-normal ${pressed}`}
					>
						{o.icon}
						<span className="truncate">{o.label}</span>
					</ToggleGroupItem>
				))}
			</ToggleGroup>
			<input
				id={id}
				name={name}
				value={value}
				required={required}
				onChange={() => {}}
				tabIndex={-1}
				aria-hidden
				className="sr-only"
			/>
			{description && (
				<FieldDescription className="line-clamp-2" title={description}>
					{description}
				</FieldDescription>
			)}
		</Field>
	);
}

// A setting with fixed values (an enum or a yes/no).
export function Pick({
	initial,
	...props
}: Omit<React.ComponentProps<typeof Choice>, "value" | "onChange"> & {
	initial: string;
}) {
	const [value, setValue] = useState(initial);
	return <Choice {...props} value={value} onChange={setValue} />;
}

export const logo = (src?: string) =>
	src ? (
		// biome-ignore lint/performance/noImgElement: tiny remote app logo
		<img src={src} alt="" loading="lazy" className="size-4 rounded-sm" />
	) : undefined;
