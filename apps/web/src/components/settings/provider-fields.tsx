"use client";

import { cn } from "cn";
import { useFormValues } from "@/components/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Provider } from "@/lib/providers";

export function ProviderFields({
	provider: p,
	error,
	setError,
	note,
	onKey,
}: {
	provider: Provider;
	error?: { text: string; field?: string };
	setError: (e: { text: string; field?: string }) => void;
	// Said under the secret field.
	note?: string;
	onKey: (key: string) => boolean;
}) {
	const values = useFormValues();
	return (
		<>
			{p.fields.map((f, i) => {
				const id = `pf-${p.id}-${f.name}`;
				const bad = error?.field === f.name;
				const said = bad ? error.text : f.type === "secret" ? note : undefined;
				return (
					<div key={f.name} className="flex flex-col gap-1.5">
						<label htmlFor={id} className="text-xs font-medium">
							{f.label}
							{f.optional && (
								<span className="font-normal text-muted-foreground">
									{" "}
									(optional)
								</span>
							)}
						</label>
						{f.type === "json" ? (
							<>
								<Textarea
									id={id}
									name={f.name}
									defaultValue={values[f.name]}
									placeholder='{"type": "service_account", …}'
									spellCheck={false}
									aria-invalid={bad}
									className="h-24 resize-none font-mono text-xs"
								/>
								<input
									type="file"
									accept="application/json,.json"
									aria-label={`Upload ${f.label}`}
									className="text-xs text-muted-foreground file:mr-2 file:rounded-md file:border file:bg-background file:px-2 file:py-1 file:text-xs"
									onChange={async (e) => {
										// Read in the browser; the file itself is never uploaded anywhere.
										const box = e.target.form?.elements.namedItem(f.name);
										const file = e.target.files?.[0];
										e.target.value = "";
										if (!file) return;
										if (file.size > 20_000)
											return setError({
												text: "That file is too big.",
												field: f.name,
											});
										if (box instanceof HTMLTextAreaElement)
											box.value = await file.text();
									}}
								/>
							</>
						) : (
							<Input
								id={id}
								autoFocus={i === 0}
								type={
									f.type === "secret"
										? "password"
										: f.type === "number"
											? "number"
											: "text"
								}
								inputMode={f.type === "number" ? "numeric" : undefined}
								autoComplete={f.type === "secret" ? "new-password" : "off"}
								spellCheck={false}
								name={f.name}
								defaultValue={values[f.name]}
								placeholder={
									f.type === "secret" && p.saved
										? "Enter it again to save changes"
										: f.placeholder
								}
								onPaste={(e) => {
									if (
										f.type === "secret" &&
										onKey(e.clipboardData.getData("text").trim())
									)
										e.preventDefault();
								}}
								aria-describedby={said ? `${id}-note` : undefined}
								// A saved custom endpoint keeps its name (it is its id).
								readOnly={f.name === "name" && p.kind === "custom" && !!p.saved}
								aria-invalid={bad}
								className={cn("h-8", f.type === "secret" && "font-mono")}
							/>
						)}
						{said && (
							<p
								id={`${id}-note`}
								role={bad ? "alert" : "status"}
								className={cn(
									"animate-in text-xs fade-in slide-in-from-top-1",
									bad ? "text-destructive" : "text-muted-foreground",
								)}
							>
								{said}
							</p>
						)}
					</div>
				);
			})}
		</>
	);
}
