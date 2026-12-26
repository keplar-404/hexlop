"use client";

import { useRef, useState } from "react";
import { Form, FormField, SubmitButton } from "@/components/form";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { AvatarStudio } from "./avatar-studio";
import { Stepper } from "./stepper";

// memory: only when editing an existing agent.
export type AgentFields = {
	title: string;
	instructions: string;
	avatar?: string;
	memory?: string;
};

export function AgentForm({
	initial,
	seed,
	submitLabel,
	onCancel,
	onSubmit,
}: {
	initial?: AgentFields;
	// The chat id (or a fresh one): picks the default face.
	seed: string;
	submitLabel: string;
	onCancel: () => void;
	// false: it failed, keep what was typed.
	onSubmit: (fields: AgentFields) => Promise<boolean | undefined>;
}) {
	const [name, setName] = useState(initial?.title ?? "");
	const [step, setStep] = useState<1 | 2>(1);
	const title = useRef<HTMLDivElement>(null);
	const { avatar, ...defaults } = initial ?? { title: "", instructions: "" };
	const go = (to: 1 | 2) => {
		setStep(to);
		// preventScroll: focusing would scroll the clipped track and cut the fields' left edge.
		if (to === 2)
			setTimeout(
				() =>
					title.current?.querySelector("input")?.focus({ preventScroll: true }),
				250,
			);
	};
	return (
		<Form
			// min-w-0: a grid child of the dialog, else the wheel's full width stretches it.
			className="flex min-w-0 flex-col gap-4"
			defaults={defaults}
			action={({ title, instructions, memory, avatar }) =>
				onSubmit({
					title: title.trim(),
					instructions: instructions.trim(),
					avatar,
					...(memory === undefined ? {} : { memory }),
				})
			}
		>
			<Stepper step={step} onStep={go} />
			{/* Both steps stay mounted: the form reads every field on submit.
			    h-0: the hidden one must not stretch the dialog. */}
			<div className="overflow-hidden">
				<div
					className="flex transition-transform duration-300 ease-out motion-reduce:transition-none"
					style={{ transform: `translateX(${step === 1 ? 0 : -100}%)` }}
				>
					<div
						className={cn("w-full shrink-0 px-0.5", step !== 1 && "h-0")}
						inert={step !== 1}
					>
						<AvatarStudio seed={seed} initial={avatar} name={name} />
					</div>
					<div
						ref={title}
						className={cn("w-full shrink-0 px-0.5", step !== 2 && "h-0")}
						inert={step !== 2}
						onInput={(e) => {
							const t = e.target as HTMLInputElement;
							if (t.name === "title") setName(t.value);
						}}
					>
						<FieldGroup>
							<FormField
								name="title"
								label="Name"
								required
								maxLength={200}
								placeholder="Research buddy"
							/>
							<FormField
								name="instructions"
								label="Instructions"
								rows={3}
								className="max-h-44"
								maxLength={4000}
								placeholder="Answer in short bullets and cite sources."
							/>
							{initial?.memory !== undefined && (
								<FormField
									name="memory"
									label="Memory"
									rows={3}
									className="max-h-44"
									maxLength={8000}
									placeholder="Nothing saved yet."
								/>
							)}
						</FieldGroup>
					</div>
				</div>
			</div>
			<DialogFooter>
				{step === 1 ? (
					<>
						<Button type="button" variant="outline" onClick={onCancel}>
							Cancel
						</Button>
						<Button type="button" onClick={() => go(2)}>
							Next
						</Button>
					</>
				) : (
					<>
						<Button type="button" variant="outline" onClick={() => go(1)}>
							Back
						</Button>
						<SubmitButton>{submitLabel}</SubmitButton>
					</>
				)}
			</DialogFooter>
		</Form>
	);
}
