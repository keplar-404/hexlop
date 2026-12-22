"use client";

import type { ClientSessionState } from "eve/client";
import { useRef } from "react";
import { MessagesSkeleton } from "@/components/chat/chat-skeleton";
import { OpenRequests } from "@/components/chat/open-requests";
import { MessageScrollerProvider } from "@/components/ui/message-scroller";
import { useGroups } from "@/features/groups/data";
import { ChatFace, useChatAvatarRef } from "@/lib/avatar";
import { cn } from "@/lib/utils";
import { useChatAgent } from "./chat-agent";
import { ChatEmpty, Suggestions } from "./chat-empty";
import { ChatMessages } from "./chat-messages";
import { useChatModels } from "./chat-models";
import { useChatRows } from "./chat-rows";
import { answerFailed } from "./chat-send";
import { useToolWatch } from "./chat-tools";
import { useUpload } from "./chat-upload";
import { Composer } from "./composer";
import { PAGE } from "./older-messages";
import { usePrompt } from "./prompt-box";
import { TurnError } from "./turn-error";
import { useChatSend } from "./use-chat-send";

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
	const chat = useChatAgent({
		chatIdRef,
		sessionId,
		session,
		events,
		embedded,
	});
	const { agent, dead, resuming, waiting, running, busy, open } = chat;
	const picks = useChatModels();
	const group = useGroups()?.find((g) => g.id === chatIdRef.current);
	const files = useUpload(chatIdRef);

	const rowsOf = useChatRows({
		agent,
		pastSessions,
		chatIdRef,
		embedded,
		open,
	});
	const { live, empty, rows, hidden, setShown, runs } = rowsOf;
	// Upload needs only the chat row, not a live eve session.
	const prompt = usePrompt(!!(savedChatId || agent.session), picks.setMode);
	const { input, setInput, menu } = prompt;
	useToolWatch(agent.messages, embedded);

	const sent = useChatSend({
		chat,
		rowsOf,
		picks,
		menu,
		files,
		chatIdRef,
		setInput,
	});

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
						<Suggestions onPick={(s) => void sent.send(s)} />
					)}

					{agent.error && !busy && !dead && (
						<TurnError agent={agent} picks={picks} sent={sent} />
					)}

					{!resuming && !dead && (
						<OpenRequests
							view={agent.view}
							chatId={savedChatId}
							onAnswer={(answers) => agent.respond(answers).catch(answerFailed)}
						/>
					)}

					<Composer
						hidden={embedded}
						onSend={() => void sent.send(input)}
						onStop={() => void agent.cancel()}
						prompt={prompt}
						files={files}
						picks={picks}
						running={running}
						resuming={resuming}
						pending={sent.pending}
						view={agent.view}
					/>
				</div>
			</MessageScrollerProvider>
		</ChatFace>
	);
}
