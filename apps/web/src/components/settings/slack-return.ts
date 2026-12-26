"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { api, errorOf } from "@/lib/api";
import { setUrl } from "@/lib/set-url";

// Tells an open Messaging section to read its state again.
export const MESSENGERS_CHANGED = "hexlop:messengers-changed";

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
		if (!code || !state) return void toast.info("Slack was not connected.");
		void (async () => {
			const res = await api.api.me.messengers.slack.finish
				.$post({ json: { code, state } })
				.catch(() => undefined);
			if (!res?.ok)
				return toast.error(await errorOf(res, "Couldn't connect Slack."));
			const { name, added } = await res.json();
			window.dispatchEvent(new Event(MESSENGERS_CHANGED));
			if (added) toast.success(`Connected. Message Hexlop in ${name}.`);
			else
				toast.info(`Connected. Now add Hexlop to ${name}, or ask an admin to.`);
		})();
	}, []);
}
