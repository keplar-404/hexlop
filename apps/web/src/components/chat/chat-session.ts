"use client";

import { Client, ClientError, type ClientSessionState } from "eve/client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth-client";

export function useStored(
	key: string,
	initial: string,
	ok: (v: string) => boolean,
) {
	const [value, setValue] = useState(initial);
	// biome-ignore lint/correctness/useExhaustiveDependencies: read once per key on mount (`ok` is new each render)
	useEffect(() => {
		try {
			const saved = localStorage.getItem(key);
			if (saved && ok(saved)) setValue(saved);
		} catch {}
	}, [key]);
	const set = (v: string) => {
		setValue(v);
		try {
			localStorage.setItem(key, v);
		} catch {}
	};
	return [value, set] as const;
}

const DEAD = new Set([
	"session_expired",
	"session_stranded",
	"session_not_active",
]);

export function isDeadSession(error: unknown) {
	if (ClientError.is(error) && error.status === 404) return true;
	// eve dev leaves runs from its previous start dormant; sends to them fail with 500.
	if (
		process.env.NODE_ENV === "development" &&
		ClientError.is(error) &&
		error.status === 500
	)
		return true;
	const code = (error as { code?: unknown } | undefined)?.code;
	return typeof code === "string" && DEAD.has(code);
}

// Whether the server still has it. eve asks for a gone session for about 45 s, with the chat locked.
export async function sessionThere({
	sessionId,
	streamIndex: startIndex,
}: ClientSessionState) {
	const client = new Client({
		auth: { bearer: async () => (await getToken()) ?? "" },
		baseUrl: window.location.origin,
	});
	try {
		const news = client.sessions
			.attach(sessionId)
			.stream({ startIndex, follow: false, reconnect: false });
		for await (const _ of news) break;
		return true;
	} catch (e) {
		// Refused (4xx): gone, or not ours. Offline or a server restart isn't: resume() tries again.
		return !isDeadSession(e) && !(ClientError.is(e) && e.status < 500);
	}
}

export async function saveSession(id: string, eveSessionId: string) {
	for (let i = 0; i < 3; i++) {
		try {
			const res = await api.api.chats[":id"].$patch({
				param: { id },
				json: { eveSessionId },
			});
			if (res.ok) return true;
		} catch {}
		await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
	}
	return false;
}
