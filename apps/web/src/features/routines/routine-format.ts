import { STATUS } from "./run-card";

// A run status's label and badge look.
const VARIANT: Record<
	string,
	"default" | "secondary" | "destructive" | "outline"
> = {
	running: "secondary",
	ok: "outline",
	failed: "destructive",
	needs_you: "default",
};
export const statusOf = (s: string) => ({
	label: STATUS[s as keyof typeof STATUS] ?? s,
	variant: VARIANT[s] ?? "outline",
});
export const day = (d: string | Date) => {
	const t = new Date(d);
	const diff = Math.round(
		(new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) /
			864e5,
	);
	return diff === 0
		? "Today"
		: diff === 1
			? "Yesterday"
			: t.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};
export const time = (d: string | Date) =>
	new Date(d).toLocaleTimeString(undefined, { timeStyle: "short" });
export const when = (d: string | Date) =>
	new Date(d).toLocaleString(undefined, {
		dateStyle: "medium",
		timeStyle: "short",
	});
