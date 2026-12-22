"use client";

import type { Interaction } from "eve/events";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { Answer } from "./open-requests";

export function SignIn({ request: { request } }: { request: Interaction }) {
	const s = request.signIn;
	return (
		<div className="flex items-center gap-3 rounded-lg border bg-card p-3">
			<p className="min-w-0 flex-1 text-sm">
				{s?.instructions ?? request.prompt}
			</p>
			{s?.url && (
				<Button
					size="sm"
					nativeButton={false}
					render={<a href={s.url} target="_blank" rel="noopener noreferrer" />}
				>
					Sign in
				</Button>
			)}
		</div>
	);
}

export function ConnectApp({
	request: { interactionId, call },
	onAnswer,
}: {
	request: Interaction;
	onAnswer: Answer;
}) {
	const slug = String(
		(call?.input as { app?: unknown } | undefined)?.app ?? "",
	);
	const [app, setApp] = useState<{
		name: string;
		logo: string | null;
		connected: boolean;
	}>();
	const [busy, setBusy] = useState(false);
	// Guards against React running the check effect twice in dev.
	const answered = useRef(false);
	const answer = (optionId: "connected" | "cancel") => {
		if (answered.current) return;
		answered.current = true;
		onAnswer([{ interactionId, optionId }])?.catch(() => {
			answered.current = false;
		});
	};

	// biome-ignore lint/correctness/useExhaustiveDependencies: check once per request
	useEffect(() => {
		void api.api.me.apps[":slug"]
			.$get({ param: { slug } })
			.then(async (res) => {
				if (!res.ok) return;
				const a = await res.json();
				setApp(a);
				if (!a.connected) return;
				const tryAnswer = (left: number) => {
					answered.current = true;
					onAnswer([{ interactionId, optionId: "connected" }])?.catch(() => {
						answered.current = false;
						if (left > 0) setTimeout(() => tryAnswer(left - 1), 1000);
					});
				};
				if (!answered.current) tryAnswer(5);
			})
			.catch(() => {});
	}, [interactionId]);

	async function connect() {
		setBusy(true);
		const res = await api.api.me.apps[":slug"].connect
			.$post({ param: { slug }, json: { returnTo: window.location.pathname } })
			.catch(() => undefined);
		const link = res?.ok ? (await res.json()).url : null;
		if (link) window.location.href = link;
		else setBusy(false);
	}

	if (!app || app.connected) return null;
	const name = app.name;
	return (
		<div className="flex items-center gap-3 rounded-lg border bg-card p-3">
			{app.logo && (
				// biome-ignore lint/performance/noImgElement: small remote app logo; white tile keeps dark logos (GitHub) visible
				<img
					src={app.logo}
					className="size-8 shrink-0 rounded-md bg-white p-1"
					alt=""
				/>
			)}
			<p className="min-w-0 flex-1 text-sm">
				Connect {name} so the assistant can continue.
			</p>
			<Button size="sm" disabled={busy} onClick={() => void connect()}>
				Connect
			</Button>
			<Button size="sm" variant="outline" onClick={() => answer("cancel")}>
				Cancel
			</Button>
		</div>
	);
}
