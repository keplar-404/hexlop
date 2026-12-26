"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, errorOf } from "@/lib/api";
import { Empty, Loading, Rows, SectionHead } from "./layout";
import { type Messenger, MessengerRow } from "./messenger-row";
import { MESSENGERS_CHANGED } from "./slack-return";

const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

async function connectTelegram() {
	// Opened before the request: browsers block a tab opened after waiting.
	const tab = window.open("about:blank", "_blank");
	const res = await api.api.me.messengers.telegram
		.$post({ json: { timezone: timezone() } })
		.catch(() => undefined);
	if (!res?.ok) {
		tab?.close();
		return toast.error(await errorOf(res, "Couldn't start connecting."));
	}
	const { url } = await res.json();
	if (tab) {
		tab.opener = null;
		tab.location.href = url;
	} else window.location.href = url;
}

async function connectSlack(add: boolean) {
	const res = await api.api.me.messengers.slack
		.$post({ json: { timezone: timezone(), add } })
		.catch(() => undefined);
	if (!res?.ok)
		return toast.error(await errorOf(res, "Couldn't start connecting."));
	window.location.href = (await res.json()).url;
}

export function MessagingSettings() {
	const [all, setAll] = useState<{ telegram: Messenger; slack: Messenger }>();
	const [failed, setFailed] = useState(false);
	const load = useCallback(async () => {
		const res = await api.api.me.messengers.$get().catch(() => undefined);
		setFailed(!res?.ok);
		if (res?.ok) setAll(await res.json());
	}, []);
	// Linking happens in Telegram: look again when the user comes back to this tab.
	useEffect(() => {
		void load();
		const when = ["focus", MESSENGERS_CHANGED];
		for (const e of when) window.addEventListener(e, load);
		return () => {
			for (const e of when) window.removeEventListener(e, load);
		};
	}, [load]);

	return (
		<>
			<SectionHead title="Messaging">
				Talk to your agents where you already chat. They answer, send files and
				ask for your OK with buttons. Start a message with an agent&apos;s name
				and a colon to reach that one.
			</SectionHead>
			<Rows>
				{!all ? (
					failed ? (
						<Empty>
							Couldn&apos;t load this. Reload the page to try again.
						</Empty>
					) : (
						<Loading>Loading…</Loading>
					)
				) : (
					<>
						<MessengerRow
							provider="telegram"
							label="Telegram"
							state={all.telegram}
							hint="The same chat as here, and your routines report there. Press Start in Telegram to finish."
							onChange={load}
						>
							{(disabled) => (
								<Button
									size="sm"
									disabled={disabled}
									onClick={() => void connectTelegram()}
								>
									Connect Telegram
								</Button>
							)}
						</MessengerRow>
						<MessengerRow
							provider="slack"
							label="Slack"
							state={all.slack}
							hint="Add Hexlop to your workspace once; then each teammate connects their own account."
							onChange={load}
						>
							{(disabled) => (
								<>
									<Button
										size="sm"
										variant="outline"
										disabled={disabled}
										onClick={() => void connectSlack(false)}
									>
										Connect me
									</Button>
									<Button
										size="sm"
										disabled={disabled}
										onClick={() => void connectSlack(true)}
									>
										Add to Slack
									</Button>
								</>
							)}
						</MessengerRow>
					</>
				)}
			</Rows>
		</>
	);
}
