"use client";

import { cn } from "cn";
import type { Interaction } from "eve/events";
import { Glide } from "@/components/ui/glide";

// One of the options, or the person's own words.
export type Given = { optionId?: string; text?: string };

export function QuestionItem({
	request: { interactionId, request },
	from,
	given,
	disabled,
	onGive,
}: {
	request: Interaction;
	from: "above" | "below";
	given?: Given;
	disabled: boolean;
	onGive: (g: Given) => void;
}) {
	const options = request.options ?? [];
	return (
		<fieldset
			disabled={disabled}
			className={cn(
				"min-w-0 animate-in p-3.5 pb-2 duration-300 fade-in motion-reduce:animate-none",
				from === "below" ? "slide-in-from-bottom-6" : "slide-in-from-top-6",
			)}
		>
			<legend className="float-left mb-2 w-full text-sm leading-snug font-medium text-pretty">
				{request.title ?? request.prompt}
			</legend>
			{request.title && (
				<p className="clear-both mb-2 text-[13px] text-muted-foreground">
					{request.prompt}
				</p>
			)}
			<div className="clear-both -mx-1 flex flex-col gap-0.5">
				<Glide items="label" className="rounded-lg" />
				{options.map((o) => (
					<label
						key={o.id}
						className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5 text-sm has-focus-visible:ring-2 has-focus-visible:ring-ring"
					>
						<input
							type="radio"
							name={interactionId}
							value={o.id}
							checked={given?.optionId === o.id}
							onChange={() => onGive({ optionId: o.id })}
							className="peer sr-only"
						/>
						<span
							aria-hidden
							className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-[1.5px] border-muted-foreground/60 transition-colors duration-200 after:size-1.5 after:scale-0 after:rounded-full after:bg-primary-foreground after:transition-transform after:duration-200 peer-checked:border-primary peer-checked:bg-primary peer-checked:after:scale-100"
						/>
						<span className="flex min-w-0 flex-col text-muted-foreground peer-checked:text-foreground">
							<span className="text-foreground">{o.label}</span>
							{o.description && (
								<span className="text-xs">{o.description}</span>
							)}
						</span>
					</label>
				))}
				{(request.allowFreeform || options.length === 0) && (
					<input
						value={given?.text ?? ""}
						onChange={(e) => onGive({ text: e.target.value })}
						aria-label="Your answer"
						placeholder={
							options.length ? "Or type your own answer…" : "Type your answer…"
						}
						className="h-9 w-full min-w-0 rounded-lg bg-transparent px-2 text-base outline-none placeholder:text-muted-foreground focus-visible:bg-muted/50 md:text-sm"
					/>
				)}
			</div>
		</fieldset>
	);
}
