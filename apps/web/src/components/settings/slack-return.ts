"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { api, errorOf } from "@/lib/api";
import { setUrl } from "@/lib/set-url";

// Tells an open Messaging section to read its state again.
export const MESSENGERS_CHANGED = "hexlop:messengers-changed";

export const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

// Signs the user in with Slack; `add` puts the bot in their workspace instead.
export async function connectSlack(add: boolean) {
	const res = await api.api.me.messengers.slack
		.$post({ json: { timezone: timezone(), add } })
		.catch(() => undefined);
	if (!res?.ok)
		return toast.error(await errorOf(res, "Couldn't start connecting."));
	window.location.href = (await res.json()).url;
}

// Back from Slack's sign-in page: its answer is in this page's address, and works once.
// Runs before Settings opens, which puts its own address there (settings-url.ts).
export function useSlackReturn() {
	const handled = useRef(false);
	useEffect(() => {
		const q = new URLSearchParams(window.location.search);
		const [code, state] = [q.get("code"), q.get("state")];
		if (handled.current || !(state || q.get("error"))) return;
		handled.current = true;
		setUrl(window.location.pathname);
		if (!code || !state)
			return void toast.info(
				state?.startsWith("add.")
					? "Hexlop isn't in your Slack workspace yet. Ask an admin to connect Slack here."
					: "Slack was not connected.",
			);
		void (async () => {
			const res = await api.api.me.messengers.slack.finish
				.$post({ json: { code, state } })
				.catch(() => undefined);
			if (!res?.ok)
				return toast.error(await errorOf(res, "Couldn't connect Slack."));
			const { name, added } = await res.json();
			window.dispatchEvent(new Event(MESSENGERS_CHANGED));
			// The first person of a workspace also adds the bot; Slack asks them once more.
			if (!added) return connectSlack(true);
			toast.success(`Connected. Message Hexlop in ${name}.`);
		})();
	}, []);
}
