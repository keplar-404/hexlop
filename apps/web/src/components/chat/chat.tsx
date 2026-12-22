"use client";

import { soleMention } from "@repo/shared/groups-input";
import {
	defaultModelId,
	type Effort,
	isImageModelId,
	mediaModels,
	videoModelId,
	visionModels,
} from "@repo/shared/models";
import { models } from "@repo/shared/models-list";
import { ClientError, type ClientSessionState } from "eve/client";
import { activeTurn, openInteractions } from "eve/events";
import {
	type EveMessage,
	type EveToolPart,
	type UseEveAgentOptions,
	useEveAgent,
} from "eve/react";
import {
	ArrowUpIcon,
	LoaderCircleIcon,
	MicIcon,
	PaperclipIcon,
	PlusIcon,
	SquareIcon,
	XIcon,
} from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { BotAvatar, GroupStack } from "@/components/bot-avatar";
import { MessagesSkeleton } from "@/components/chat/chat-skeleton";
import { ChatStats } from "@/components/chat/chat-stats";
import {
	AssistantMessage,
	PendingAssistant,
	RUNNING,
	UserMessage,
	withCommands,
} from "@/components/chat/messages";
import { ModelStudio } from "@/components/chat/model-studio";
import { OpenRequests } from "@/components/chat/open-requests";
import { PastSessions } from "@/components/chat/past-sessions";
import { defaultMode, ModePicker } from "@/components/chat/pickers";
import { commandsIn, usePromptMenu } from "@/components/chat/prompt-menu";
import { startOrder } from "@/components/chat/split-turn";
import { useSubagents } from "@/components/chat/subagents";
import { useDictation } from "@/components/chat/voice";
import {
	Attachment,
	AttachmentAction,
	AttachmentActions,
	AttachmentContent,
	AttachmentDescription,
	AttachmentMedia,
	AttachmentTitle,
} from "@/components/ui/attachment";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@/components/ui/empty";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupTextarea,
} from "@/components/ui/input-group";
import {
	MessageScroller,
	MessageScrollerButton,
	MessageScrollerContent,
	MessageScrollerItem,
	MessageScrollerProvider,
	MessageScrollerViewport,
	useMessageScrollerScrollable,
} from "@/components/ui/message-scroller";
import { refreshUsage } from "@/features/credits/usage";
import { useGroups } from "@/features/groups/data";
import { RunCard } from "@/features/routines/agent-routines";
import {
	refreshAgentRuns,
	refreshRoutines,
	useAgentRuns,
} from "@/features/routines/data";
import {
	api,
	notifyAttention,
	notifyChatsChanged,
	notifyStatus,
} from "@/lib/api";
import { getToken } from "@/lib/auth-client";
import { ChatFace, useChatAvatarRef } from "@/lib/avatar";
import {
	dropCachedChat,
	forgetChatCheck,
	getCachedList,
	putCachedChat,
	recorded,
} from "@/lib/chat-cache";
import {
	setComputerBusy,
	setComputerSession,
	setComputerSteps,
	setMemoryBusy,
} from "@/lib/chat-ui";
import { modelIn, useOwnModels } from "@/lib/providers";
import { cn } from "@/lib/utils";

const SUGGESTIONS = [
	"Search the web for this week's top AI news.",
	"What can you do?",
	"Set up a routine that sends me a morning briefing.",
];

// The user's own clock (their time zone) picks the greeting.
const greeting = () => {
	const h = new Date().getHours();
	return h < 5
		? "Good evening"
		: h < 12
			? "Good morning"
			: h < 17
				? "Good afternoon"
				: "Good evening";
};

// Native method: Next patches history.replaceState and would navigate.
const setUrl = (path: string) =>
	History.prototype.replaceState.call(
		window.history,
		window.history.state,
		"",
		path,
	);

const MODES = ["ask", "plan", "full"];

function useStored(key: string, initial: string, ok: (v: string) => boolean) {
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
function isDeadSession(error: unknown) {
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

async function saveSession(id: string, eveSessionId: string) {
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

// Loading a finished chat replays every helper's stream (hundreds of renders in a group):
// follow only helpers opened after load, unless a turn was still running.
// shortcut: an old helper continued later (same task) shows no live steps until its reply lands.
export function followNew(events?: unknown[]) {
	const list = (events ?? []) as {
		type: string;
		data?: { sessionId?: string };
	}[];
	const count = (t: string) => list.filter((e) => e.type === t).length;
	if (count("turn.started") > count("turn.settled")) return true;
	const old = new Set(
		list.flatMap((e) =>
			e.type === "child.opened" && e.data?.sessionId ? [e.data.sessionId] : [],
		),
	);
	return old.size
		? ({ sessionId }: { sessionId: string }) => !old.has(sessionId)
		: true;
}

// The text-only copy (metadata.imported) is hidden once earlier turns are drawn in full.
export function liveMessages<M extends { metadata?: unknown }>(
	messages: readonly M[],
	earlierShown: boolean,
) {
	return earlierShown
		? messages.filter((m) => !(m.metadata as { imported?: boolean })?.imported)
		: messages;
}

const PAGE = 20;
function OlderMessages({
	hidden,
	onMore,
}: {
	hidden: number;
	onMore: () => void;
}) {
	const { start } = useMessageScrollerScrollable();
	// biome-ignore lint/correctness/useExhaustiveDependencies: load when the top is reached
	useEffect(() => {
		if (hidden > 0 && !start) onMore();
	}, [hidden, start]);
	if (hidden === 0) return null;
	return (
		<Button
			variant="outline"
			size="xs"
			className="absolute top-2 left-1/2 z-10 -translate-x-1/2"
			onClick={onMore}
		>
			Show {Math.min(hidden, PAGE)} earlier messages
		</Button>
	);
}

export function Chat({
	chatId: savedChatId,
	sessionId,
	session,
	events,
	pastSessions = [],
	embedded,
}: {
	chatId?: string;
	sessionId?: string | null;
	// Earlier sessions of this chat, shown above from their own events.
	pastSessions?: readonly string[];
	session?: ClientSessionState;
	events?: unknown[];
	// Read only in the right panel (a routine run): no composer, doesn't take over the panel.
	embedded?: boolean;
}) {
	const chatIdRef = useRef(savedChatId);
	const avatarRef = useChatAvatarRef(savedChatId);
	// The agent's name for the empty-chat greeting, from the sidebar's cached list.
	const [agentName, setAgentName] = useState("");
	useEffect(() => {
		if (savedChatId)
			void getCachedList().then((l) =>
				setAgentName(l?.find((c) => c.id === savedChatId)?.title ?? ""),
			);
	}, [savedChatId]);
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
		followWhile: (view) =>
			activeTurn(view) !== undefined || openInteractions(view).length > 0,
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
	const [input, setInput] = useState("");
	const [model, setModel] = useStored(
		"k4.model",
		defaultModelId,
		(v) => v.startsWith("byok:") || models.some((m) => m.id === v),
	);
	const own = useOwnModels();
	const [effort, setEffort] = useState<Effort>();
	const [vision, setVision] = useStored(
		"k4.vision",
		visionModels[0].id,
		(v) => visionModels.some((m) => m.id === v) || v.startsWith("byok:"),
	);
	const [image, setImage] = useStored(
		"k4.image",
		mediaModels.image[0].id,
		// The server checks a your-key pick again (parseMediaRef).
		(v) => v.startsWith("byok:") || isImageModelId(v),
	);
	const [video, setVideo] = useStored(
		"k4.video",
		mediaModels.video[0].id,
		(v) => videoModelId.safeParse(v).success || v.startsWith("byok:"),
	);
	const current = modelIn(own, model);
	const textOnly = current.vision === false;
	const [mode, setMode] = useStored("k4.mode", defaultMode, (v) =>
		MODES.includes(v),
	);
	const formRef = useRef<HTMLFormElement>(null);
	const fileRef = useRef<HTMLInputElement>(null);
	const madeAgents = useRef(new Set<string>());
	const inputRef = useRef<HTMLTextAreaElement>(null);
	const marksRef = useRef<HTMLDivElement>(null);
	const [sweep, setSweep] = useState(0);
	const group = useGroups()?.find((g) => g.id === chatIdRef.current);
	// Group chat: who answered a turn, by the same rule the agent routes by (channels/eve.ts).
	const speakerAfter = (user: EveMessage | undefined) => {
		if (!group) return undefined;
		const text = (user?.parts ?? [])
			.flatMap((p) => (p.type === "text" ? [p.text] : []))
			.join(" ");
		return (
			soleMention(
				text,
				group.members.map((id, i) => ({ id, name: group.names[i] ?? "" })),
			) ?? { id: group.admin ?? chatIdRef.current ?? "new", name: "Admin" }
		);
	};
	const [upload, setUpload] = useState<{
		name: string;
		type?: string;
		key?: string;
		read?: string;
		state: "uploading" | "done" | "error";
	}>();

	async function attach(file: File) {
		const chatId = chatIdRef.current;
		if (!chatId) return;
		const type = file.type || "application/octet-stream";
		setUpload({ name: file.name, state: "uploading" });
		try {
			const res = await api.api.files.upload.$post({
				json: { chatId, name: file.name, type, size: file.size },
			});
			if (!res.ok) throw new Error(String(res.status));
			const { key, name, put, read } = await res.json();
			const sent = await fetch(put, {
				method: "PUT",
				headers: { "content-type": type },
				body: file,
			});
			if (!sent.ok) throw new Error(String(sent.status));
			setUpload({ name, type, key, read, state: "done" });
		} catch {
			setUpload({ name: file.name, state: "error" });
		}
	}

	const dead = isDeadSession(agent.error);
	const resuming = agent.status === "resuming" && !dead;

	// Resume only a running turn; a paused question shows at once from saved events.
	// biome-ignore lint/correctness/useExhaustiveDependencies: once, on open
	useEffect(() => {
		if (
			sessionId &&
			(!events?.length ||
				(activeTurn(agent.view) && openInteractions(agent.view).length === 0))
		)
			void agent.resume().catch(() => {});
	}, []);
	const order = startOrder(agent.events);
	const [past, setPast] = useState<{
		messages: typeof agent.messages;
		order: typeof order;
	}>({ messages: [], order: new Map() });
	// A new session starts with a text-only copy of earlier turns: hide it where they're drawn in full.
	const live = liveMessages(
		agent.messages,
		past.messages.length + pastSessions.length > 0,
	);
	let empty =
		past.messages.length === 0 && live.length === 0 && !pastSessions.length;
	const [shown, setShown] = useState(PAGE);
	// Earlier sessions are over: their rows never stream.
	const rows = [
		...past.messages.map(
			(m, i) => [m, past.order, `p${i}:${m.id}`, true] as const,
		),
		...live.map((m) => [m, order, m.id, false] as const),
	];
	const hidden = Math.max(0, rows.length - shown);
	// A turn paused on a question isn't running: no timer, normal Send.
	const open = openInteractions(agent.view).length;
	const waiting = open > 0;
	// This agent's routine runs: shown in its chat, and their approvals in its badge.
	const runs = useAgentRuns(embedded ? undefined : chatIdRef.current).data
		?.runs;
	const runNeeds = runs?.reduce((n, r) => n + r.needs, 0) ?? 0;
	if (runs?.length) empty = false;
	// biome-ignore lint/correctness/useExhaustiveDependencies: embedded never changes
	useEffect(() => {
		if (chatIdRef.current && !embedded)
			notifyAttention(chatIdRef.current, open + runNeeds);
	}, [open, runNeeds]);
	// Each run sits before the first message that came after it (turn times from the events).
	const turnAt = new Map<string, number>();
	for (const e of agent.events) {
		const t = (e.data as { turnId?: unknown } | undefined)?.turnId;
		if (typeof t === "string" && !turnAt.has(t))
			turnAt.set(t, Date.parse(e.meta.at));
	}
	// A message without a turn time (user messages, earlier sessions) takes the one before it.
	let last = Number.NEGATIVE_INFINITY;
	const rowAt = rows.slice(hidden).map(([m]) => {
		const t = m.metadata?.turnId ? turnAt.get(m.metadata.turnId) : undefined;
		if (t !== undefined) last = t;
		return last;
	});
	const runsBefore = new Map<number, typeof runs>();
	for (const run of [...(runs ?? [])].reverse()) {
		const at = Date.parse(run.startedAt);
		let i = rowAt.findIndex((t) => t > at);
		if (i < 0) i = rowAt.length;
		runsBefore.set(i, [...(runsBefore.get(i) ?? []), run]);
	}
	const running = activeTurn(agent.view) !== undefined && !waiting;
	const busy = agent.status === "busy" || running;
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
	const voice = useDictation((text) =>
		setInput((v) => (v.trim() ? `${v.trimEnd()} ${text}` : text)),
	);
	const menu = usePromptMenu({
		draft: input,
		setDraft: setInput,
		focus: () => inputRef.current?.focus(),
		// Upload needs only the chat row, not a live eve session.
		attach:
			savedChatId || agent.session ? () => fileRef.current?.click() : undefined,
		setMode,
	});
	let savingMemory = false;
	let usingComputer = false;
	let usedComputer = false;
	let asking = false;
	const computerSteps: EveToolPart[] = [];
	for (const m of agent.messages)
		for (const p of m.parts) {
			if (p.type !== "tool") continue;
			const computer =
				p.name.startsWith("computer_") ||
				// power_on/off_computer: the panel drops its stream on power-off, or it wakes the computer.
				p.name.endsWith("_computer") ||
				p.name === "browser" ||
				p.name === "app";
			if (computer) {
				usedComputer = true;
				computerSteps.push(p);
			}
			if (p.name === "create_agent" || p.name === "edit_agent") {
				const out = p.output as { id?: string; name?: string } | undefined;
				if (RUNNING.has(p.state)) madeAgents.current.add(p.callId);
				else if (out?.id && out.name && madeAgents.current.delete(p.callId))
					queueMicrotask(() =>
						notifyChatsChanged({
							id: out.id as string,
							title: out.name as string,
						}),
					);
			}
			if (p.name === "delete_agent") {
				const out = p.output as { deleted?: { id: string }[] } | undefined;
				if (RUNNING.has(p.state)) madeAgents.current.add(p.callId);
				else if (out?.deleted?.length && madeAgents.current.delete(p.callId)) {
					const gone = out.deleted.map((d) => d.id);
					queueMicrotask(() => {
						for (const id of gone) {
							void dropCachedChat(id);
							forgetChatCheck(id);
						}
						notifyChatsChanged();
					});
				}
			}
			if (!RUNNING.has(p.state)) continue;
			if (p.name.startsWith("profile__")) savingMemory = true;
			// Turning it off isn't using it: busy would wake the computer.
			if (computer && p.name !== "power_off_computer") usingComputer = true;
			if (p.name === "ask_question") asking = true;
		}
	if (asking && usedComputer) usingComputer = true;
	useEffect(() => {
		setMemoryBusy(savingMemory);
		return () => setMemoryBusy(false);
	}, [savingMemory]);
	useEffect(() => {
		setComputerBusy(usingComputer);
		return () => setComputerBusy(false);
	}, [usingComputer]);
	const stepsKey = computerSteps.map((p) => p.callId + p.state).join();
	// biome-ignore lint/correctness/useExhaustiveDependencies: stepsKey stands for computerSteps
	useEffect(() => {
		if (embedded) return;
		setComputerSteps(computerSteps);
		return () => setComputerSteps([]);
	}, [stepsKey]);
	const eveSession = agent.session?.sessionId;
	// biome-ignore lint/correctness/useExhaustiveDependencies: embedded never changes
	useEffect(() => {
		if (embedded) return;
		setComputerSession(eveSession, chatIdRef.current);
		return () => setComputerSession(undefined);
	}, [eveSession]);

	useEffect(() => {
		const id = chatIdRef.current;
		if (!id || !agent.session || agent.status !== "idle") return;
		void putCachedChat(id, {
			session: agent.session,
			events: recorded(agent.events),
		});
	}, [agent.status, agent.session, agent.events]);

	// One send at a time: a ref, since state lags a fast double Enter.
	const sending = useRef(false);
	const [pending, setPending] = useState<string>();
	async function send(text: string) {
		if (!text.trim() || resuming || sending.current) return;
		const names = commandsIn(text).map((c) => c.name);
		sending.current = true;
		setPending(
			names.includes("/clear")
				? "Clearing this chat…"
				: names.includes("/compact")
					? "Compacting this chat…"
					: "Sending…",
		);
		try {
			await sendNow(text);
		} finally {
			sending.current = false;
			setPending(undefined);
		}
	}

	async function sendNow(
		text: string,
		dead_ = dead,
		picked?: string[],
		pickedChats?: string[],
	) {
		if (commandsIn(text).some((c) => c.name === "/compact")) {
			setInput("");
			if (!agent.session || dead_)
				return void toast.info("Nothing to compact yet.");
			return void (await agent.compact().then(
				() => toast.success("Compacting this chat to free its context."),
				() => toast.error("Could not compact this chat."),
			));
		}
		if (commandsIn(text).some((c) => c.name === "/clear")) {
			const id = chatIdRef.current;
			setInput("");
			if (!id || empty) return void toast.info("Nothing to clear yet.");
			const res = await api.api.chats[":id"].clear
				.$post({ param: { id } })
				.catch(() => undefined);
			if (!res?.ok) return void toast.error("Could not clear this chat.");
			// Its routines' runs went too: drop their cached chats and refetch the runs once.
			const { chatIds } = await res.json();
			for (const c of [id, ...chatIds]) {
				void dropCachedChat(c);
				forgetChatCheck(c);
			}
			if (chatIds.length) {
				refreshAgentRuns(id);
				refreshRoutines();
			}
			savedSessionRef.current = undefined;
			setPast({ messages: [], order: new Map() });
			agent.newSession();
			return void toast.success("Chat cleared.");
		}
		const t = menu.compose(text.trim());
		const mcp = picked ?? menu.pickedMcp();
		const chats = pickedChats ?? menu.pickedChats();
		menu.clearChips();
		setInput("");
		const reseed = dead_ && chatIdRef.current;
		if (reseed) {
			setPast({ messages: [...past.messages, ...live], order });
			agent.newSession();
		}
		if (!chatIdRef.current) {
			const res = await api.api.chats
				.$post({ json: { title: t.slice(0, 80) } })
				.catch(() => undefined);
			if (!res?.ok) return setInput(t);
			const { id } = await res.json();
			chatIdRef.current = id;
			setUrl(`/dashboard/chat/${encodeURIComponent(id)}`);
			notifyChatsChanged({ id, title: t.slice(0, 80).trim() });
		}
		try {
			const file = upload?.state === "done" ? upload : undefined;
			const inline =
				!textOnly &&
				!(file?.type === "application/pdf" && current.pdf === false);
			const message =
				file?.read && file.type && inline
					? [
							{
								type: "text" as const,
								text: `${t}\n\n(Attached ${file.name}, file id \`${file.key}\`.)`,
							},
							{
								type: "file" as const,
								data: file.read,
								mediaType: file.type,
								filename: file.name,
							},
						]
					: file && !inline
						? `${t}\n\n(Attached ${file.name}, file id \`${file.key}\`.)`
						: t;
			await agent.send(message, {
				clientContext: {
					model,
					reasoning: effort ?? null,
					mode,
					vision,
					image,
					video,
					tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
					...(mcp.length ? { mcp } : {}),
					...(chats.length ? { chats } : {}),
					...(reseed ? { reseed } : {}),
					chat: chatIdRef.current,
				},
			});
			if (file) setUpload(undefined);
		} catch (error) {
			// Session gone (other PC or restart): retry once in a new seeded session.
			if (!reseed && isDeadSession(error)) return sendNow(t, true, mcp, chats);
			setInput(t);
		}
	}

	return (
		<ChatFace value={chatIdRef.current}>
			<MessageScrollerProvider autoScroll>
				<div
					className={cn(
						"flex h-[calc(100dvh-4rem)] min-h-0 w-full flex-col gap-2 px-3 pb-1.5 *:mx-auto *:w-full *:max-w-4xl sm:px-6",
						// A run in the right panel: a gap under the tab bar, inside the same height.
						embedded && "pt-4",
					)}
				>
					<div className="min-h-0 flex-1 max-w-none!">
						{resuming && empty ? (
							<MessagesSkeleton />
						) : empty ? (
							<Empty className="h-full">
								<EmptyHeader>
									<EmptyMedia className="[--stack-bg:var(--background)]">
										{group ? (
											<GroupStack
												members={
													group.admin
														? [group.admin, ...group.members]
														: group.members
												}
												size={72}
											/>
										) : (
											<BotAvatar
												chatId={chatIdRef.current ?? "new"}
												avatar={avatarRef}
												size={88}
												live
												label="Your agent"
											/>
										)}
									</EmptyMedia>
									<EmptyTitle>{greeting()}</EmptyTitle>
									<EmptyDescription>
										{agentName
											? `I'm ${agentName}, your teammate. How can I help you today?`
											: "I'm your teammate. How can I help you today?"}
									</EmptyDescription>
								</EmptyHeader>
							</Empty>
						) : (
							<MessageScroller>
								<MessageScrollerViewport className="[scrollbar-width:auto]!">
									<MessageScrollerContent
										aria-busy={busy}
										className="mx-auto max-w-4xl gap-6 pb-8"
									>
										{hidden === 0 && savedChatId && (
											<PastSessions chatId={savedChatId} ids={pastSessions} />
										)}
										{rows.slice(hidden).map(([m, o, key, ended], i) => (
											<Fragment key={key}>
												{runsBefore.get(i)?.map((run) => (
													<MessageScrollerItem key={run.id} messageId={run.id}>
														<ChatFace value={chatIdRef.current}>
															<RunCard run={run} />
														</ChatFace>
													</MessageScrollerItem>
												))}
												<MessageScrollerItem messageId={key}>
													{m.role === "user" ? (
														<UserMessage message={m} />
													) : (
														<ChatFace
															value={
																speakerAfter(rows[hidden + i - 1]?.[0])?.id ??
																chatIdRef.current
															}
														>
															<AssistantMessage
																speaker={
																	speakerAfter(rows[hidden + i - 1]?.[0])?.name
																}
																message={m}
																streaming={
																	!ended &&
																	!waiting &&
																	m.metadata?.status === "streaming"
																}
																order={o}
																// The red error under the chat belongs to the last turn: its face shows it.
																failed={
																	hidden + i === rows.length - 1 &&
																	!!agent.error &&
																	!busy &&
																	!dead
																}
															/>
														</ChatFace>
													)}
												</MessageScrollerItem>
											</Fragment>
										))}
										{runsBefore.get(rows.length - hidden)?.map((run) => (
											<MessageScrollerItem key={run.id} messageId={run.id}>
												<ChatFace value={chatIdRef.current}>
													<RunCard run={run} />
												</ChatFace>
											</MessageScrollerItem>
										))}
										{busy && live.at(-1)?.role === "user" && (
											<MessageScrollerItem messageId="pending">
												<ChatFace
													value={
														speakerAfter(live.at(-1))?.id ?? chatIdRef.current
													}
												>
													<PendingAssistant />
												</ChatFace>
											</MessageScrollerItem>
										)}
									</MessageScrollerContent>
								</MessageScrollerViewport>
								<OlderMessages
									hidden={hidden}
									onMore={() => setShown((n) => n + PAGE)}
								/>
								<MessageScrollerButton />
							</MessageScroller>
						)}
					</div>

					{!busy && !resuming && empty && (
						<div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap">
							{SUGGESTIONS.map((s) => (
								<Button
									key={s}
									variant="outline"
									size="sm"
									className="shrink-0"
									onClick={() => void send(s)}
								>
									{s}
								</Button>
							))}
						</div>
					)}

					{agent.error && !busy && !dead && (
						<p role="alert" className="text-sm text-destructive">
							{agent.error.message}
						</p>
					)}

					{!resuming && !dead && (
						<OpenRequests
							view={agent.view}
							onAnswer={(answers) =>
								agent.respond(answers).catch((error: unknown) => {
									if (isDeadSession(error))
										return void toast.info(
											"This session is no longer running (it was on another computer, or the agent restarted). Send a message to continue the chat.",
										);
									if (!/resuming/.test(String((error as Error)?.message)))
										toast.error("Could not send your answer. Try again.");
									throw error;
								})
							}
						/>
					)}

					<form
						ref={formRef}
						className={embedded ? "hidden" : "relative"}
						onSubmit={(e) => {
							e.preventDefault();
							void send(input);
						}}
					>
						{menu.menu}
						<InputGroup className="isolate overflow-hidden rounded-xl bg-card shadow-md transition-[border-color,box-shadow] has-[[data-slot=input-group-control]:focus-visible]:ring-2 dark:bg-card">
							{sweep > 0 && (
								<span
									key={sweep}
									data-sweep
									aria-hidden
									className="pointer-events-none absolute inset-0 -z-10 animate-[sweep_1500ms_cubic-bezier(0.16,1,0.3,1)_both] bg-[linear-gradient(90deg,transparent,var(--primary),var(--chart-2),var(--chart-3),var(--chart-2),var(--primary),transparent)]"
								/>
							)}
							{(upload || menu.chipList) && (
								<InputGroupAddon
									align="block-start"
									className="flex-wrap gap-1.5"
								>
									{menu.chipList}
									{upload && (
										<Attachment
											size="xs"
											state={upload.state}
											className="max-w-56 animate-[pop-in_200ms_cubic-bezier(0.23,1,0.32,1)_both]"
										>
											{upload.read && upload.type?.startsWith("image/") ? (
												<AttachmentMedia variant="image">
													<Dialog>
														<DialogTrigger
															aria-label={`Preview ${upload.name}`}
															className="size-full cursor-zoom-in"
														>
															{/* biome-ignore lint/performance/noImgElement: a local blob: preview, next/image can't optimize it */}
															<img
																src={upload.read}
																alt=""
																className="size-full object-cover"
															/>
														</DialogTrigger>
														<DialogContent
															showCloseButton={false}
															className="w-auto max-w-[90vw] bg-transparent p-0 ring-0 sm:max-w-[90vw]"
														>
															{/* biome-ignore lint/performance/noImgElement: a local blob: preview, next/image can't optimize it */}
															<img
																src={upload.read}
																alt={upload.name}
																className="max-h-[90vh] max-w-[90vw] rounded-xl object-contain"
															/>
														</DialogContent>
													</Dialog>
												</AttachmentMedia>
											) : (
												<AttachmentMedia>
													<PaperclipIcon />
												</AttachmentMedia>
											)}
											<AttachmentContent>
												<AttachmentTitle>{upload.name}</AttachmentTitle>
												{upload.state === "error" && (
													<AttachmentDescription>
														Upload failed
													</AttachmentDescription>
												)}
											</AttachmentContent>
											<AttachmentActions>
												<AttachmentAction
													aria-label="Remove file"
													onClick={() => setUpload(undefined)}
												>
													<XIcon />
												</AttachmentAction>
											</AttachmentActions>
										</Attachment>
									)}
								</InputGroupAddon>
							)}
							<div className="relative w-full">
								<div
									ref={marksRef}
									aria-hidden
									className="pointer-events-none absolute inset-0 overflow-hidden px-3 pt-3 pb-2 text-base break-words whitespace-pre-wrap text-transparent md:text-sm"
								>
									{withCommands(
										`${input}
`,
										// -mx cancels px so the box widens without moving the text under it.
										"-mx-1 rounded-md bg-primary/20 px-1 py-0.5 text-transparent ring-1 ring-primary/50",
									)}
								</div>
								<InputGroupTextarea
									ref={inputRef}
									value={input}
									onChange={(e) => {
										setInput(e.target.value);
										menu.onType();
									}}
									placeholder={
										voice.state === "recording"
											? "Listening…"
											: running
												? "Steer the assistant…"
												: "Ask anything. @ for files and apps, / for commands"
									}
									aria-label="Message"
									aria-expanded={menu.open}
									disabled={resuming}
									className="relative max-h-40 min-h-14 px-3 pt-3 placeholder:overflow-hidden placeholder:text-ellipsis placeholder:whitespace-nowrap text-base md:text-sm"
									onScroll={(e) => {
										if (marksRef.current)
											marksRef.current.scrollTop = e.currentTarget.scrollTop;
									}}
									onKeyDown={(e) => {
										if (menu.onKeyDown(e)) return e.preventDefault();
										if (
											e.key === "Enter" &&
											!e.shiftKey &&
											!e.nativeEvent.isComposing
										) {
											e.preventDefault();
											formRef.current?.requestSubmit();
										}
									}}
								/>
							</div>
							<InputGroupAddon
								align="block-end"
								// Labels follow the bar's own width (pickers.tsx @[..rem]), not the screen's.
								className="@container w-full min-w-0 flex-nowrap px-3 pt-1 pb-3"
							>
								<input
									ref={fileRef}
									type="file"
									hidden
									onChange={(e) => {
										const f = e.target.files?.[0];
										e.target.value = "";
										if (f) void attach(f);
									}}
								/>
								<InputGroupButton
									type="button"
									size="icon-sm"
									variant={menu.plus ? "secondary" : "ghost"}
									aria-label="Add files, web search and apps"
									aria-expanded={menu.plus}
									disabled={upload?.state === "uploading"}
									className="-ml-2 rounded-lg transition-transform active:scale-95"
									onClick={menu.togglePlus}
								>
									<PlusIcon
										className={
											menu.plus
												? "rotate-45 transition-transform"
												: "transition-transform"
										}
									/>
								</InputGroupButton>
								<ModelStudio
									model={model}
									effort={effort}
									onModel={(m) => {
										if (m !== model && modelIn(own, m).flagship)
											setSweep((s) => s + 1);
										setModel(m);
										setEffort(undefined);
									}}
									onEffort={setEffort}
									vision={vision}
									onVision={setVision}
									image={image}
									onImage={setImage}
									video={video}
									onVideo={setVideo}
								/>
								<ModePicker value={mode} onChange={setMode} />
								<div className="ml-auto flex shrink-0 items-center gap-1">
									{voice.supported && (
										<InputGroupButton
											type="button"
											size="icon-sm"
											variant={
												voice.state === "recording" ? "default" : "ghost"
											}
											className="size-7 rounded-lg"
											aria-pressed={voice.state === "recording"}
											disabled={voice.state === "working"}
											aria-label={
												voice.state === "recording"
													? "Stop and type what I said"
													: "Voice typing"
											}
											title={
												voice.state === "recording"
													? "Stop and type what I said"
													: "Voice typing"
											}
											onClick={voice.toggle}
										>
											{voice.state === "working" ? (
												<LoaderCircleIcon className="animate-spin" />
											) : voice.state === "recording" ? (
												<span
													aria-hidden
													className="flex h-3.5 items-center gap-0.5"
												>
													{[0, 150, 300].map((d) => (
														<span
															key={d}
															className="h-full w-0.5 animate-[eq-bounce_900ms_ease-in-out_infinite] rounded-full bg-current"
															style={{ animationDelay: `${d}ms` }}
														/>
													))}
												</span>
											) : (
												<MicIcon />
											)}
										</InputGroupButton>
									)}
									{running && !input.trim() ? (
										<InputGroupButton
											type="button"
											size="icon-sm"
											variant="default"
											className="size-7 rounded-lg transition-transform active:scale-95"
											onClick={() => void agent.cancel()}
										>
											<SquareIcon />
											<span className="sr-only">Stop</span>
										</InputGroupButton>
									) : (
										<InputGroupButton
											type="submit"
											size="icon-sm"
											variant="default"
											className="size-7 rounded-lg transition-transform enabled:active:scale-95 has-[>svg]:pr-px"
											disabled={!input.trim() || resuming || !!pending}
										>
											{pending ? (
												<LoaderCircleIcon className="animate-spin" />
											) : (
												<ArrowUpIcon />
											)}
											<span className="sr-only">{pending ?? "Send"}</span>
										</InputGroupButton>
									)}
								</div>
							</InputGroupAddon>
						</InputGroup>
					</form>
					{/* A run in the right panel has no stats line. */}
					{!embedded && (
						<div
							aria-live="polite"
							className="flex min-h-5 shrink-0 items-center justify-center"
						>
							{/* Always shown; only the numbers change. The send button shows sending. */}
							<ChatStats
								view={agent.view}
								contextWindow={current.contextWindow}
							/>
						</div>
					)}
				</div>
			</MessageScrollerProvider>
		</ChatFace>
	);
}
