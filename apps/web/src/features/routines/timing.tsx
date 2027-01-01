import type { Repeat } from "@repo/shared/repeats";

export type { Repeat };

const LABEL: Record<Repeat, string> = {
	once: "Once",
	daily: "Daily",
	weekdays: "Weekdays",
	weekly: "Weekly",
	monthly: "Monthly",
};

// 1 January 2023 was a Sunday, day 0.
export const dayName = (day: number, weekday: "long" | "short") =>
	new Date(2023, 0, 1 + day, 12).toLocaleDateString(undefined, { weekday });

// What the timing part of a form says, as the API takes it.
export const timingOf = (v: Record<string, string>) => ({
	startAt: v.startAt,
	days: (v.days ?? "").split(",").filter(Boolean).map(Number),
	times: (v.times ?? "").split(",").filter(Boolean),
});

export const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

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
	repeat: string;
	days: number[];
	times: string[];
	app?: string | null;
}) {
	// Trigger module: the watched app, when known (gmail -> "When a Gmail event happens").
	if (!r.startAt)
		return r.app
			? `When a ${appName(r.app)} event happens`
			: "When an app event happens";
	const [date, first] = r.startAt.split("T");
	const time = [first, ...r.times].sort().join(", ");
	if (r.repeat === "once") return `Once on ${date} at ${first}`;
	if (r.repeat === "weekly")
		return `Every ${
			r.days.length > 1
				? r.days
						// Monday first, Sunday (0) last.
						.toSorted((a, b) => (a || 7) - (b || 7))
						.map((d) => dayName(d, "short"))
						.join(", ")
				: dayName(r.days[0] ?? new Date(`${date}T12:00`).getDay(), "long")
		} at ${time}`;
	if (r.repeat === "monthly")
		return `Monthly on day ${Number(date.slice(8))} at ${time}`;
	return `${LABEL[r.repeat as Repeat]} at ${time}`;
}
