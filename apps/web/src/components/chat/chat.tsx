"use client";

import type { ClientSessionState } from "eve/client";
import { activeTurn, openInteractions } from "eve/events";
import { type UseEveAgentOptions, useEveAgent } from "eve/react";
import { PlusIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { MessagesSkeleton } from "@/components/chat/chat-skeleton";
import { ChatStats } from "@/components/chat/chat-stats";
import { ModelStudio } from "@/components/chat/model-studio";
import { OpenRequests } from "@/components/chat/open-requests";
import { ModePicker } from "@/components/chat/pickers";
import { commandsIn } from "@/components/chat/prompt-commands";
import { usePromptMenu } from "@/components/chat/prompt-menu";
import { startOrder } from "@/components/chat/split-turn";
import { useSubagents } from "@/components/chat/subagent-store";
import { withCommands } from "@/components/chat/user-message";
import { useDictation } from "@/components/chat/voice";
import { Button } from "@/components/ui/button";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupTextarea,
} from "@/components/ui/input-group";
import { MessageScrollerProvider } from "@/components/ui/message-scroller";
import { refreshUsage } from "@/features/credits/usage";
import { useGroups } from "@/features/groups/data";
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
	putCachedChat,
	recorded,
} from "@/lib/chat-cache";
import { setComputerSession } from "@/lib/chat-ui";
import { modelIn } from "@/lib/providers";
import { cn } from "@/lib/utils";
import { ChatEmpty } from "./chat-empty";
import { ChatMessages } from "./chat-messages";
import { useChatModels } from "./chat-models";
import { isDeadSession, saveSession, setUrl } from "./chat-session";
import { useToolWatch } from "./chat-tools";
import { UploadChip, useUpload } from "./chat-upload";
import { followNew, liveMessages, SUGGESTIONS } from "./chat-view";
import { SendButton, VoiceButton } from "./composer-buttons";
import { PAGE } from "./older-messages";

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
	const {
		model,
		setModel,
		own,
		effort,
		setEffort,
		vision,
		setVision,
		image,
		setImage,
		video,
		setVideo,
		current,
		textOnly,
		mode,
		setMode,
	} = useChatModels();
	const formRef = useRef<HTMLFormElement>(null);
	const fileRef = useRef<HTMLInputElement>(null);
	const inputRef = useRef<HTMLTextAreaElement>(null);
	const marksRef = useRef<HTMLDivElement>(null);
	const [sweep, setSweep] = useState(0);
	const group = useGroups()?.find((g) => g.id === chatIdRef.current);
	const { upload, setUpload, attach } = useUpload(chatIdRef);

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
	useToolWatch(agent.messages, embedded);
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
							<ChatEmpty
								group={group}
								chatId={chatIdRef.current}
								savedChatId={savedChatId}
								avatarRef={avatarRef}
							/>
						) : (
							<ChatMessages
								rows={rows}
								hidden={hidden}
								runs={runs}
								events={agent.events}
								group={group}
								chatId={chatIdRef.current}
								savedChatId={savedChatId}
								pastSessions={pastSessions}
								busy={busy}
								waiting={waiting}
								live={live}
								failed={!!agent.error && !busy && !dead}
								onMore={() => setShown((n) => n + PAGE)}
							/>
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
										<UploadChip
											upload={upload}
											onRemove={() => setUpload(undefined)}
										/>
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
									{voice.supported && <VoiceButton voice={voice} />}
									<SendButton
										running={running}
										input={input}
										resuming={resuming}
										pending={pending}
										onStop={() => void agent.cancel()}
									/>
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
