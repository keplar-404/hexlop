import type { AppType } from "backend/app";
import { hc } from "hono/client";
import { forgetToken, getToken } from "@/lib/auth-client";

export const API_URL =
	process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787";

export const api = hc<AppType>(API_URL, {
	// 401: token went stale early; drop it and retry once (JSON bodies are resendable).
	fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
		const call = async () => {
			const headers = new Headers(init?.headers);
			headers.set("authorization", `Bearer ${(await getToken()) ?? ""}`);
			return fetch(input, { ...init, headers });
		};
		const res = await call();
		if (res.status !== 401) return res;
		forgetToken();
		return call();
	},
});

export const CHATS_CHANGED = "chats-changed";
export const notifyChatsChanged = (created?: {
	id: string;
	title: string;
	avatar?: string | null;
	blurb?: string;
	updatedAt?: string;
}) => window.dispatchEvent(new CustomEvent(CHATS_CHANGED, { detail: created }));

// A finished turn's last reply, for the sidebar's second line (no list refetch).
export const CHAT_STATUS = "chat-status";
export const notifyStatus = (id: string, status: string) =>
	window.dispatchEvent(
		new CustomEvent(CHAT_STATUS, {
			detail: { id, status, updatedAt: new Date().toISOString() },
		}),
	);

// An open chat reports how many approvals/questions wait for the user, so its sidebar badge stays current.
export const CHAT_ATTENTION = "chat-attention";
export const notifyAttention = (id: string, n: number) =>
	window.dispatchEvent(new CustomEvent(CHAT_ATTENTION, { detail: { id, n } }));

// A failed response's { error } message, or the fallback.
export const errorOf = async (res: Response | undefined, fallback: string) =>
	((await res?.json().catch(() => ({}))) as { error?: string } | undefined)
		?.error ?? fallback;
