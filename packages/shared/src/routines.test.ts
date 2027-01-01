import { expect, test } from "bun:test";
import { capRefusal, rowOrRefusal } from "./routine-queries";
import { nextRun, zonedTime } from "./routine-time";
import { needsUser, slugsIn } from "./routines";

const iso = (d: Date | null) => d?.toISOString() ?? null;

test("zonedTime handles fixed and DST zones", () => {
	expect(iso(zonedTime(2026, 12, 1, 9, 0, "Asia/Dhaka"))).toBe(
		"2026-12-01T03:00:00.000Z",
	);
	expect(iso(zonedTime(2026, 1, 15, 9, 0, "America/New_York"))).toBe(
		"2026-01-15T14:00:00.000Z",
	);
	expect(iso(zonedTime(2026, 7, 15, 9, 0, "America/New_York"))).toBe(
		"2026-07-15T13:00:00.000Z",
	);
});

test("nextRun", () => {
	const base = { startAt: "2026-12-01T09:00", timezone: "Asia/Dhaka" };
	const now = new Date("2026-11-27T00:00:00Z");
	expect(iso(nextRun({ ...base, repeat: "once" }, now))).toBe(
		"2026-12-01T03:00:00.000Z",
	);
	expect(
		nextRun({ ...base, repeat: "once" }, new Date("2026-12-02T00:00:00Z")),
	).toBeNull();
	const ran = new Date("2026-12-01T03:00:00Z");
	expect(iso(nextRun({ ...base, repeat: "daily" }, ran))).toBe(
		"2026-12-02T03:00:00.000Z",
	);
	expect(iso(nextRun({ ...base, repeat: "weekly" }, ran))).toBe(
		"2026-12-08T03:00:00.000Z",
	);
	expect(
		iso(
			nextRun(
				{ ...base, repeat: "weekdays" },
				new Date("2026-12-04T03:00:00Z"),
			),
		),
	).toBe("2026-12-07T03:00:00.000Z");
	expect(
		iso(
			nextRun(
				{ startAt: "2027-01-31T08:00", timezone: "UTC", repeat: "monthly" },
				new Date("2027-01-31T08:00:00Z"),
			),
		),
	).toBe("2027-03-31T08:00:00.000Z");
});

test("nextRun on several weekdays and at several times", () => {
	const utc = { startAt: "2026-12-01T09:00", timezone: "UTC" } as const;
	const runs = (r: Parameters<typeof nextRun>[0], from: string, n: number) => {
		const out: (string | undefined)[] = [];
		for (let at = new Date(from); out.length < n; ) {
			const next = nextRun(r, at) as Date;
			out.push(iso(next)?.slice(0, 16));
			at = next;
		}
		return out;
	};
	// 1 December 2026 is a Tuesday.
	expect(
		runs({ ...utc, repeat: "weekly", days: [5, 2] }, "2026-11-30", 3),
	).toEqual(["2026-12-01T09:00", "2026-12-04T09:00", "2026-12-08T09:00"]);
	// Times before the start's on the first day are past; order doesn't matter.
	expect(
		runs(
			{ ...utc, repeat: "daily", times: ["17:30", "07:00"] },
			"2026-11-30",
			4,
		),
	).toEqual([
		"2026-12-01T09:00",
		"2026-12-01T17:30",
		"2026-12-02T07:00",
		"2026-12-02T09:00",
	]);
	// Across the clock change in New York each run keeps its local time.
	expect(
		runs(
			{
				startAt: "2026-03-07T09:00",
				timezone: "America/New_York",
				repeat: "daily",
				times: ["22:00"],
			},
			"2026-03-07T00:00:00Z",
			4,
		),
	).toEqual([
		"2026-03-07T14:00",
		"2026-03-08T03:00",
		"2026-03-08T13:00",
		"2026-03-09T02:00",
	]);
});

test("needsUser and slugsIn", () => {
	expect(needsUser("GMAIL_SEND_EMAIL")).toBe(true);
	expect(needsUser("SLACK_CHAT_POST_MESSAGE")).toBe(true);
	expect(needsUser("GITHUB_MERGE_A_PULL_REQUEST")).toBe(true);
	expect(needsUser("GMAIL_CREATE_EMAIL_DRAFT")).toBe(false);
	expect(needsUser("GOOGLESHEETS_BATCH_UPDATE")).toBe(false);
	expect(needsUser("GMAIL_FETCH_EMAILS")).toBe(false);
	expect(
		slugsIn({ tools: [{ tool_slug: "GMAIL_SEND_EMAIL" }, { tool_slug: "X" }] }),
	).toEqual(["GMAIL_SEND_EMAIL", "X"]);
	expect(slugsIn({ connector: "a", tool: "post_thing" })).toEqual([
		"post_thing",
	]);
});

test("capRefusal reads the database cap's message, and nothing else", () => {
	const e = new Error("Failed query", {
		cause: new Error("routine_cap: An agent can have up to 5 routines."),
	});
	expect(capRefusal(e)).toBe("An agent can have up to 5 routines.");
	expect(capRefusal(new Error("duplicate key"))).toBeNull();
	expect(capRefusal(undefined)).toBeNull();
});

test("rowOrRefusal gives the row or the cap's message, and never hides another error", async () => {
	const cap = new Error("routine_cap: You can have up to 50 routines.");
	expect(await rowOrRefusal(Promise.resolve([{ id: "a" }]))).toEqual({
		id: "a",
	});
	expect(await rowOrRefusal(Promise.reject(cap))).toBe(
		"You can have up to 50 routines.",
	);
	await expect(
		rowOrRefusal(Promise.reject(new Error("db down"))),
	).rejects.toThrow("db down");
});
