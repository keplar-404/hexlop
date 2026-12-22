"use client";

import { cn } from "cn";
import { ExternalLinkIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Form, type FormValues, SubmitButton } from "@/components/form";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { Provider } from "@/lib/providers";
import { ProviderFields } from "./provider-fields";

export function ProviderForm({
	provider: p,
	onClose,
	onSaved,
}: {
	provider: Provider;
	onClose: () => void;
	onSaved: () => void;
}) {
	const [error, setError] = useState<{ text: string; field?: string }>();

	async function save(values: FormValues) {
		const id = p.id === "custom" ? `custom-${values.name?.trim() ?? ""}` : p.id;
		const res = await api.api.me.providers[":id"]
			.$put({ param: { id }, json: { values } })
			.catch(() => undefined);
		if (res?.ok) {
			// The form's reset drops the secrets from the page.
			toast.success(`${p.name} saved. Its models are in the model picker.`);
			return onSaved();
		}
		const body = (await res?.json().catch(() => null)) as {
			error?: string;
			field?: string;
		} | null;
		setError({
			text: body?.error ?? "Could not save. Check your connection.",
			field: body?.field,
		});
		return false;
	}

	return (
		<Form
			action={save}
			defaults={Object.fromEntries(
				p.fields.map((f) => {
					const v = p.saved?.config[f.name];
					return [f.name, Array.isArray(v) ? v.join(", ") : String(v ?? "")];
				}),
			)}
			className={cn(
				"flex flex-col gap-3 pl-12",
				p.fields.length === 1 &&
					"sm:flex-row sm:flex-wrap sm:items-end [&>:first-child]:sm:min-w-48 [&>:first-child]:sm:flex-1",
			)}
		>
			<ProviderFields provider={p} error={error} setError={setError} />
			{error && (
				<p role="alert" className="text-xs text-destructive">
					{error.text}
				</p>
			)}
			<div className="flex flex-wrap items-center gap-2">
				<SubmitButton size="sm">Save</SubmitButton>
				<Button type="button" variant="ghost" size="sm" onClick={onClose}>
					Cancel
				</Button>
				{p.doc && (
					<a
						href={p.doc}
						target="_blank"
						rel="noreferrer"
						className="ml-auto flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
					>
						{p.name} docs
						<ExternalLinkIcon className="size-3" />
					</a>
				)}
			</div>
		</Form>
	);
}
