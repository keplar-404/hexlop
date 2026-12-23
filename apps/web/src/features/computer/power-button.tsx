"use client";

import { LoaderCircleIcon, PowerIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, errorOf } from "@/lib/api";
import { COMPUTER_CHANGED, type Monitor } from "./monitor-data";

// Turns the computer on or off. Off stops working agents, so that takes a second click.
export function PowerButton({
	data,
	read,
}: {
	data: Monitor;
	read: () => Promise<boolean>;
}) {
	const [busy, setBusy] = useState(false);
	const [asked, setAsked] = useState(false);
	const on = data.state === "on";
	const working = !!data.use?.agents.some((a) => a.state === "working");
	const sure = asked && on && working;

	async function flip() {
		if (on && working && !asked) return setAsked(true);
		setAsked(false);
		setBusy(true);
		const pc = api.api.me.computer;
		// Opening its live view is what starts it.
		const r = await (on ? pc.pause.$post() : pc.$get({ query: {} })).catch(
			() => undefined,
		);
		if (r?.ok) window.dispatchEvent(new Event(COMPUTER_CHANGED));
		else
			toast.error(
				await errorOf(r, `Couldn't turn it ${on ? "off" : "on"}. Try again.`),
			);
		await read();
		setBusy(false);
	}

	return (
		<Button
			size="sm"
			variant={sure ? "destructive" : on ? "outline" : "default"}
			disabled={busy || data.state === "moving"}
			onClick={() => void flip()}
			onBlur={() => setAsked(false)}
		>
			{busy ? <LoaderCircleIcon className="animate-spin" /> : <PowerIcon />}
			{busy
				? on
					? "Turning off…"
					: "Turning on…"
				: sure
					? "Stop the working agent?"
					: on
						? "Turn off"
						: "Turn on"}
		</Button>
	);
}
