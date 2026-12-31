import type { Repeat } from "./repeats";

// ---- Time
export function offsetMinutes(at: Date, timeZone: string) {
	const p = Object.fromEntries(
		new Intl.DateTimeFormat("en-US", {
			timeZone,
			hourCycle: "h23",
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit",
		})
			.formatToParts(at)
			.map((x) => [x.type, x.value]),
	);
	const asUtc = Date.UTC(
		+p.year,
		+p.month - 1,
		+p.day,
		+p.hour,
		+p.minute,
		+p.second,
	);
	return Math.round((asUtc - at.getTime()) / 60_000);
}

export function zonedTime(
	y: number,
	m: number,
	d: number,
	h: number,
	min: number,
	timeZone: string,
) {
	const guess = Date.UTC(y, m - 1, d, h, min);
	const first = guess - offsetMinutes(new Date(guess), timeZone) * 60_000;
	// Again at the result offset, for DST days.
	return new Date(guess - offsetMinutes(new Date(first), timeZone) * 60_000);
}

export const validTimezone = (tz: string) => {
	try {
		new Intl.DateTimeFormat("en-US", { timeZone: tz });
		return true;
	} catch {
		return false;
	}
};

export const START = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export const validStart = (s: string) => START.test(s);

export const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

type Timing = {
	startAt: string;
	repeat: Repeat;
	timezone: string;
	days?: number[];
	times?: string[];
};

export function nextRun(r: Timing, after: Date): Date | null {
	const m = START.exec(r.startAt);
	if (!m) return null;
	const [y, mo, d, h, mi] = m.slice(1).map(Number);
	const first = zonedTime(y, mo, d, h, mi, r.timezone);
	if (r.repeat === "once") return first > after ? first : null;
	const startDay = Date.UTC(y, mo - 1, d);
	const weekdays = r.days?.length ? r.days : [new Date(startDay).getUTCDay()];
	const times = [`${m[4]}:${m[5]}`, ...(r.times ?? [])]
		.sort()
		.map((t) => t.split(":").map(Number));
	const today = Math.max(
		startDay,
		Date.UTC(after.getUTCFullYear(), after.getUTCMonth(), after.getUTCDate()) -
			86_400_000,
	);
	for (let day = today, n = 0; n < 400; day += 86_400_000, n++) {
		const c = new Date(day);
		const wd = c.getUTCDay();
		const ok =
			r.repeat === "daily" ||
			(r.repeat === "weekdays" && wd >= 1 && wd <= 5) ||
			(r.repeat === "weekly" && weekdays.includes(wd)) ||
			(r.repeat === "monthly" && c.getUTCDate() === d);
		if (!ok) continue;
		for (const [hour, minute] of times) {
			const t = zonedTime(
				c.getUTCFullYear(),
				c.getUTCMonth() + 1,
				c.getUTCDate(),
				hour,
				minute,
				r.timezone,
			);
			if (t > after && t >= first) return t;
		}
	}
	return null;
}
