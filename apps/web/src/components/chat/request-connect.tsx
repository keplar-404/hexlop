"use client";

import type { Interaction } from "eve/events";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { connectApp } from "@/lib/connect-app";
import { AskCard } from "./ask-card";
import type { Answer } from "./open-requests";

export function SignIn({ request: { request } }: { request: Interaction }) {
	const s = request.signIn;
	return (
		<AskCard
			title="Sign in to carry on"
			reason={s?.instructions ?? request.prompt}
		>
			{s?.url && (
				<Button
					size="sm"
					nativeButton={false}
					render={<a href={s.url} target="_blank" rel="noopener noreferrer" />}
				>
					Sign in
				</Button>
			)}
		</AskCard>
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
		if (!(await connectApp(slug))) setBusy(false);
	}

	const name = app?.name ?? slug;
	const logo = app?.logo && (
		// biome-ignore lint/performance/noImgElement: small remote app logo; white tile keeps dark logos (GitHub) visible
		<img src={app.logo} className="size-5 rounded bg-white p-0.5" alt="" />
	);
	return (
		<AskCard
			title={`Let your agent use ${name}`}
			reason={`It needs your ${name} account to go on. You sign in at ${name}; your password never comes here.`}
			busy={
				app?.connected
					? `${name} is connected, carrying on…`
					: busy
						? `Opening ${name}…`
						: undefined
			}
			evidence={
				app && {
					head: "Waiting on",
					rows: [`${name} account`],
					chip: (
						<>
							{logo}
							Not connected yet
						</>
					),
				}
			}
		>
			<Button size="sm" onClick={() => void connect()}>
				Connect {name}
			</Button>
			<Button size="sm" variant="outline" onClick={() => answer("cancel")}>
				Cancel
			</Button>
		</AskCard>
	);
}
