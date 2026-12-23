"use client";

import { BotIcon, MonitorIcon } from "lucide-react";
import { BotAvatar } from "@/components/bot-avatar";
import { Empty, Rows, StatusText } from "@/components/settings/layout";
import { Blocks } from "@/features/credits/dots";
import { useChatAvatarRef } from "@/lib/avatar";
import { mb, type Use } from "./monitor-data";

const STATE = {
	working: "Working",
	idle: "Idle",
	waiting: "Waiting for room",
} as const;

// Each agent's share of the computer, busiest first, then the user's own desktop.
export function AgentUse({ use }: { use: Use }) {
	const total = (use.now?.memTotal ?? 0) / 1024 ** 2;
	const agents = [...use.agents].sort((a, b) => b.mb - a.mb);
	const rows = [
		...agents,
		...(use.mine
			? [{ ...use.mine, title: "Your desktop", chatId: undefined }]
			: []),
	];
	return (
		<Rows>
			{agents.length === 0 && (
				<Empty>
					{use.seen
						? "No agent has a desktop open right now."
						: "Couldn't read the agents. Trying again…"}
				</Empty>
			)}
			{rows.map((r) => (
				<div
					key={r.name}
					className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 px-4 py-3 @lg:grid-cols-[minmax(0,1fr)_9rem_9rem]"
				>
					<div className="flex min-w-0 items-center gap-2.5">
						<Face chatId={r.chatId} mine={r.name === "user"} />
						<div className="min-w-0">
							<p className="truncate text-sm font-medium">{r.title}</p>
							{r.name !== "user" && (
								<StatusText on={r.state === "working"}>
									{STATE[r.state]}
								</StatusText>
							)}
						</div>
					</div>
					<Share label="CPU" text={`${r.cpu}%`} value={r.cpu} max={100} />
					<Share label="RAM" text={mb(r.mb)} value={r.mb} max={total} />
				</div>
			))}
		</Rows>
	);
}

// The agent's own face, as in the sidebar; a tile for the user's desktop or an agent with no chat yet.
function Face({ chatId, mine }: { chatId?: string; mine: boolean }) {
	const avatar = useChatAvatarRef(chatId);
	if (chatId) return <BotAvatar chatId={chatId} avatar={avatar} size={32} />;
	const Icon = mine ? MonitorIcon : BotIcon;
	return (
		<span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
			<Icon className="size-4" />
		</span>
	);
}

function Share({
	label,
	text,
	value,
	max,
}: {
	label: string;
	text: string;
	value: number;
	max: number;
}) {
	return (
		<div className="flex flex-col gap-1.5 @max-lg:col-span-2">
			<span className="flex justify-between text-xs">
				<span className="font-mono text-muted-foreground">{label}</span>
				<span className="font-medium tabular-nums">{text}</span>
			</span>
			<Blocks value={value} max={max} count={18} />
		</div>
	);
}
