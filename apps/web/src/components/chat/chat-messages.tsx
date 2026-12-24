"use client";

import { soleMention } from "@repo/shared/groups-input";
import type { EveMessage, useEveAgent } from "eve/react";
import { Fragment } from "react";
import { AssistantMessage, PendingAssistant } from "@/components/chat/messages";
import { OlderMessages } from "@/components/chat/older-messages";
import { PastSessions } from "@/components/chat/past-sessions";
import type { startOrder } from "@/components/chat/split-turn";
import { textOf, UserMessage } from "@/components/chat/user-message";
import {
	MessageScroller,
	MessageScrollerButton,
	MessageScrollerContent,
	MessageScrollerItem,
	MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import type { GroupItem } from "@/features/groups/data";
import type { AgentRun } from "@/features/routines/data";
import { RunCard } from "@/features/routines/run-card";
import { ChatFace } from "@/lib/avatar";
import { placeRuns } from "./chat-rows";

type Order = ReturnType<typeof startOrder>;
export type ChatRow = readonly [EveMessage, Order, string, boolean];

// The chat's messages, with routine runs placed by time and the pending reply.
export function ChatMessages({
	rows,
	hidden,
	runs,
	events,
	group,
	chatId,
	savedChatId,
	pastSessions,
	busy,
	waiting,
	live,
	failed,
	onMore,
}: {
	rows: ChatRow[];
	hidden: number;
	runs?: AgentRun[];
	events: ReturnType<typeof useEveAgent>["events"];
	group?: GroupItem;
	chatId?: string;
	savedChatId?: string;
	pastSessions: readonly string[];
	busy: boolean;
	waiting: boolean;
	live: readonly EveMessage[];
	// The last turn failed (the red error under the chat): its face shows it.
	failed: boolean;
	onMore: () => void;
}) {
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
			) ?? { id: group.admin ?? chatId ?? "new", name: "Admin" }
		);
	};
	// The last answer can be asked for again.
	const asked = rows.at(-2)?.[0];
	const retry = !busy && asked?.role === "user" ? textOf(asked) : undefined;
	const runsBefore = placeRuns(rows.slice(hidden), runs, events);
	// The runs that go before row i.
	const runItems = (i: number) =>
		runsBefore.get(i)?.map((run) => (
			<MessageScrollerItem key={run.id} messageId={run.id}>
				<ChatFace value={chatId}>
					<RunCard run={run} />
				</ChatFace>
			</MessageScrollerItem>
		));
	return (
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
							{runItems(i)}
							<MessageScrollerItem messageId={key}>
								{m.role === "user" ? (
									<UserMessage message={m} />
								) : (
									<ChatFace
										value={
											speakerAfter(rows[hidden + i - 1]?.[0])?.id ?? chatId
										}
									>
										<AssistantMessage
											speaker={speakerAfter(rows[hidden + i - 1]?.[0])?.name}
											message={m}
											streaming={
												!ended && !waiting && m.metadata?.status === "streaming"
											}
											order={o}
											// The red error under the chat belongs to the last turn: its face shows it.
											failed={failed && hidden + i === rows.length - 1}
											retry={hidden + i === rows.length - 1 ? retry : undefined}
										/>
									</ChatFace>
								)}
							</MessageScrollerItem>
						</Fragment>
					))}
					{runItems(rows.length - hidden)}
					{busy && live.at(-1)?.role === "user" && (
						<MessageScrollerItem messageId="pending">
							<ChatFace value={speakerAfter(live.at(-1))?.id ?? chatId}>
								<PendingAssistant />
							</ChatFace>
						</MessageScrollerItem>
					)}
				</MessageScrollerContent>
			</MessageScrollerViewport>
			<OlderMessages hidden={hidden} onMore={onMore} />
			<MessageScrollerButton />
		</MessageScroller>
	);
}
