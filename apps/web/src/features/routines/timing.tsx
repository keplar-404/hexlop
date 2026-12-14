"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export const REPEATS = [
	"once",
	"daily",
	"weekdays",
	"weekly",
	"monthly",
] as const;
export type Repeat = (typeof REPEATS)[number];
const LABEL: Record<Repeat, string> = {
	once: "Once",
	daily: "Daily",
	weekdays: "Weekdays",
	weekly: "Weekly",
	monthly: "Monthly",
};

export const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function RepeatPicker({
	value,
	onChange,
}: {
	value: Repeat;
	onChange: (r: Repeat) => void;
}) {
	return (
		<ToggleGroup
			variant="outline"
			size="sm"
			className="flex-wrap"
			value={[value]}
			onValueChange={(v: string[]) => v[0] && onChange(v[0] as Repeat)}
		>
			{REPEATS.map((r) => (
				<ToggleGroupItem key={r} value={r} aria-label={LABEL[r]}>
					{LABEL[r]}
				</ToggleGroupItem>
			))}
		</ToggleGroup>
	);
}

// App ids are lowercase slugs (googlecalendar): known ones get their real names, others a capital.
const APP_NAMES: Record<string, string> = {
	github: "GitHub",
	gitlab: "GitLab",
	googlecalendar: "Google Calendar",
	googledocs: "Google Docs",
	googledrive: "Google Drive",
	googlesheets: "Google Sheets",
	hubspot: "HubSpot",
	linkedin: "LinkedIn",
	youtube: "YouTube",
	clickup: "ClickUp",
	whatsapp: "WhatsApp",
};
export const appName = (slug: string) =>
	APP_NAMES[slug] ?? `${slug[0].toUpperCase()}${slug.slice(1)}`;

export function describeTiming(r: {
	startAt: string;
	repeat: Repeat;
	app?: string | null;
}) {
	// Trigger module: the watched app, when known (gmail -> "When a Gmail event happens").
	if (!r.startAt)
		return r.app
			? `When a ${appName(r.app)} event happens`
			: "When an app event happens";
	const [date, time] = r.startAt.split("T");
	if (r.repeat === "once") return `Once on ${date} at ${time}`;
	if (r.repeat === "weekly")
		return `Every ${new Date(`${date}T12:00`).toLocaleDateString(undefined, { weekday: "long" })} at ${time}`;
	if (r.repeat === "monthly")
		return `Monthly on day ${Number(date.slice(8))} at ${time}`;
	return `${LABEL[r.repeat]} at ${time}`;
}
