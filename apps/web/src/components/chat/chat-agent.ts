import type { ClientSessionState } from "eve/client";
import { activeTurn, openInteractions } from "eve/events";
import { type UseEveAgentOptions, useEveAgent } from "eve/react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
	isDeadSession,
	saveSession,
	sessionThere,
} from "@/components/chat/chat-session";
import { followNew } from "@/components/chat/chat-view";
import { useSubagents } from "@/components/chat/subagent-store";
import { useReconnect } from "@/components/chat/use-reconnect";
import { refreshUsage, useLiveUsage } from "@/features/credits/usage";
import { notifyStatus } from "@/lib/api";
import { getToken } from "@/lib/auth-client";
import { putCachedChat, recorded } from "@/lib/chat-cache";
import { setComputerSession } from "@/lib/chat-ui";

// The chat's eve agent: resumes a running turn, saves the session to the chat row, caches
// settled events, and tells the sidebar and the computer panel what it does.
export function useChatAgent({
	chatIdRef,
	sessionId,
	session,
	events,
	embedded,
}: {
	chatIdRef: React.RefObject<string | undefined>;
	sessionId?: string | null;
	session?: ClientSessionState;
	events?: unknown[];
	embedded?: boolean;
}) {
	const savedSessionRef = useRef(sessionId ?? undefined);
	const [followAgents] = useState(() => followNew(events));
	const agent = useEveAgent({
		auth: { bearer: async () => (await getToken()) ?? "" },
		followAgents,
		...(sessionId
			? {
					initialSession: session ?? { sessionId, streamIndex: 0 },
					initialEvents: events as UseEveAgentOptions["initialEvents"],
				}
			: {}),
		// Open all the time: Slack, Telegram and meetings start turns in this chat too. A run in the right
		// panel closes when it is done.
		followWhile: (view) =>
			!embedded ||
			activeTurn(view) !== undefined ||
			openInteractions(view).length > 0,
		onSessionChange: (session) => {
			const id = chatIdRef.current;
			const sid = session?.sessionId;
			if (!id || !sid || sid === savedSessionRef.current) return;
			savedSessionRef.current = sid;
			void saveSession(id, sid).then((ok) => {
				if (ok) return;
				savedSessionRef.current = undefined;
				toast.error(
					"Could not save this chat. It may be missing from history.",
				);
			});
		},
	});
	useSubagents(agent);
	const dead = isDeadSession(agent.error);
	const resuming = agent.status === "resuming" && !dead;

	// Reads on from the saved events. A run in the right panel: only while it works.
	// biome-ignore lint/correctness/useExhaustiveDependencies: once, on open
	useEffect(() => {
		const saved = agent.session;
		if (!sessionId || !saved) return;
		let here = true;
		const working =
			!events?.length ||
			(activeTurn(agent.view) && openInteractions(agent.view).length === 0);
		void (async () => {
			if (!working && (embedded || !(await sessionThere(saved)))) return;
			if (here) await agent.resume();
		})().catch(() => {});
		return () => {
			here = false;
		};
	}, []);
	useReconnect(agent);
	// A turn paused on a question isn't running: no timer, normal Send.
	const open = openInteractions(agent.view).length;
	const waiting = open > 0;
	// A dead session never ends its turn, so it counts as idle: the next message starts a new one.
	const running = activeTurn(agent.view) !== undefined && !waiting && !dead;
	const busy = (agent.status === "busy" && !dead) || running;
	useLiveUsage(busy, 15_000);
	// When a turn ends, its last reply becomes the sidebar's second line.
	const wasBusy = useRef(false);
	// biome-ignore lint/correctness/useExhaustiveDependencies: only on busy -> idle
	useEffect(() => {
		const ended = wasBusy.current && !busy;
		wasBusy.current = busy;
		if (ended) refreshUsage();
		if (!ended || embedded || !chatIdRef.current) return;
		const last = agent.events.findLast(
			(e) =>
				e.type === "content.completed" &&
				(e.data as { kind?: unknown }).kind === "text",
		);
		const text = (last?.data as { value?: unknown } | undefined)?.value;
		if (typeof text === "string" && text.trim())
			notifyStatus(chatIdRef.current, text.slice(0, 200));
	}, [busy]);
	const eveSession = agent.session?.sessionId;
	// biome-ignore lint/correctness/useExhaustiveDependencies: embedded never changes
	useEffect(() => {
		if (embedded) return;
		setComputerSession(eveSession, chatIdRef.current);
		return () => setComputerSession(undefined);
	}, [eveSession]);

	// biome-ignore lint/correctness/useExhaustiveDependencies: chatIdRef is a ref
	useEffect(() => {
		const id = chatIdRef.current;
		if (!id || !agent.session || agent.status !== "idle") return;
		void putCachedChat(id, {
			session: agent.session,
			events: recorded(agent.events),
		});
	}, [agent.status, agent.session, agent.events]);
	return {
		agent,
		savedSessionRef,
		dead,
		resuming,
		open,
		waiting,
		running,
		busy,
	};
}
