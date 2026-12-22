"use client";

import { ClientError } from "eve/client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

// Native method: Next patches history.replaceState and would navigate.
export const setUrl = (path: string) =>
	History.prototype.replaceState.call(
		window.history,
		window.history.state,
		"",
		path,
	);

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
