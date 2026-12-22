"use client";
// Module: run a routine when a connected app's event happens (Composio trigger). Hooked into create-dialog.tsx.
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getApps } from "@/components/chat/prompt-sources";
import { FormField, type FormValues } from "@/components/form";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { api } from "@/lib/api";
import { Choice, type Event, logo, Pick } from "./event-choice";

export function EventFields() {
	const [apps, setApps] = useState<
		{ slug: string; name: string; logo?: string }[]
	>([]);
	const [app, setApp] = useState("");
	const [events, setEvents] = useState<Event[]>();
	const [slug, setSlug] = useState("");
	useEffect(() => {
		getApps().then(
			(p) => setApps(p.connected),
			() => {},
		);
	}, []);
	useEffect(() => {
		if (!app) return;
		setEvents(undefined);
		setSlug("");
		api.api["routine-triggers"].types
			.$get({ query: { app } })
			.then(async (r) => {
				if (!r.ok) throw new Error();
				setEvents((await r.json()).types as Event[]);
			})
			.catch(() => toast.error("Could not load this app's events."));
	}, [app]);
	const event = events?.find((e) => e.slug === slug);
	const settings = Object.entries(event?.config.properties ?? {});
	return (
		<>
			{apps.length ? (
				<Choice
					label="App"
					required
					value={app}
					onChange={setApp}
					options={apps.map((a) => ({
						value: a.slug,
						label: a.name,
						icon: logo(a.logo),
					}))}
				/>
			) : (
				<Field>
					<FieldLabel>App</FieldLabel>
					<FieldDescription>Connect an app first.</FieldDescription>
				</Field>
			)}
			{events &&
				(events.length ? (
					<Choice
						label="Event"
						name="slug"
						required
						vertical
						value={slug}
						onChange={setSlug}
						options={events.map((e) => ({
							value: e.slug,
							label: e.name.replace(/\s*trigger$/i, ""),
						}))}
					/>
				) : (
					<Field>
						<FieldLabel>Event</FieldLabel>
						<FieldDescription>This app has no events.</FieldDescription>
					</Field>
				))}
			{settings.length > 0 && (
				<div className="flex flex-col gap-4 rounded-lg border bg-muted/30 p-4">
					<p className="font-medium">Event settings</p>
					{settings.map(([k, p]) => {
						const label = p.title ?? k;
						const required = event?.config.required?.includes(k);
						const value = p.default == null ? undefined : String(p.default);
						const list = p.type === "boolean" ? ["true", "false"] : p.enum;
						const n = p.type === "number" || p.type === "integer";
						return list ? (
							<Pick
								key={`${slug}.${k}`}
								label={label}
								name={`cfg.${p.type === "boolean" ? "b" : "s"}.${k}`}
								initial={value ?? list[0]}
								description={p.description}
								options={list.map((v) => ({ value: v, label: v }))}
							/>
						) : (
							<FormField
								key={`${slug}.${k}`}
								name={`cfg.${n ? "n" : "s"}.${k}`}
								label={label}
								type={n ? "number" : "text"}
								required={required}
								defaultValue={value}
								description={
									p.description && (
										<span className="line-clamp-2" title={p.description}>
											{p.description}
										</span>
									)
								}
							/>
						);
					})}
				</div>
			)}
		</>
	);
}

// The form's text values back to the trigger's typed settings; empty ones are left out.
export const eventConfig = (v: FormValues) =>
	Object.fromEntries(
		Object.entries(v).flatMap(([k, x]) => {
			const m = /^cfg\.([nbs])\.(.+)$/.exec(k);
			if (!m || x === "") return [];
			return [
				[m[2], m[1] === "n" ? Number(x) : m[1] === "b" ? x === "true" : x],
			];
		}),
	);
