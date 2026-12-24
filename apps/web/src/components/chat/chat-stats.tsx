"use client";

import { runs, type SessionView, turns, usage } from "eve/events";
import {
	CoinsIcon,
	DatabaseZapIcon,
	FootprintsIcon,
	GaugeIcon,
	MessagesSquareIcon,
} from "lucide-react";
import { contextUsed } from "@/components/chat/context-used";
import { tokens as short } from "@/components/chat/pickers";

const fmt = new Intl.NumberFormat("en", { notation: "compact" });

export function ChatStats({
	view,
	contextWindow,
}: {
	view: SessionView;
	contextWindow: number;
}) {
	// Always shown, from 0 in a new chat: only the values change.
	const all = runs(view);
	const total = usage(view).total;
	const last = all.findLast((r) => r.usage);
	const used = contextUsed(all);
	// Of the picked model's window: that is the one the next message goes to.
	const context = used / contextWindow;
	const ms =
		last?.startedAt && last.endedAt
			? Date.parse(last.endedAt) - Date.parse(last.startedAt)
			: 0;
	const tps = last?.usage && ms > 0 ? last.usage.outputTokens / (ms / 1000) : 0;
	const tokens = total.inputTokens + total.outputTokens;
	return (
		<p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 sm:gap-x-4 text-xs text-muted-foreground tabular-nums">
			{[
				{
					Icon: MessagesSquareIcon,
					label: "Turns",
					value: `${turns(view).length} turns`,
				},
				{
					Icon: FootprintsIcon,
					label: "Steps",
					value: `${all.length} steps`,
				},
				{
					Icon: GaugeIcon,
					label: "Tokens per second",
					value: `${Math.round(tps)} tok/s`,
				},
				{
					Icon: CoinsIcon,
					label: "Tokens used",
					value: `${fmt.format(tokens)} tok`,
				},
				{
					Icon: DatabaseZapIcon,
					label: "Input read from the prompt cache",
					value: `${total.inputTokens > 0 ? Math.round((total.cacheReadTokens / total.inputTokens) * 100) : 0}% cached`,
				},
			].map((item) => (
				<span
					key={item.label}
					className="flex items-center gap-1.5"
					title={item.label}
				>
					<item.Icon aria-hidden className="size-3" />
					<span className="sr-only">{item.label}:</span>
					{item.value}
				</span>
			))}
			{
				<span className="flex items-center gap-1.5" title="Context used">
					<svg aria-hidden viewBox="0 0 16 16" className="size-3 -rotate-90">
						<circle
							cx="8"
							cy="8"
							r="6.5"
							fill="none"
							strokeWidth="2.5"
							className="stroke-muted"
						/>
						<circle
							cx="8"
							cy="8"
							r="6.5"
							fill="none"
							strokeWidth="2.5"
							pathLength={100}
							strokeDasharray={`${Math.min(context, 1) * 100} 100`}
							className="stroke-current"
						/>
					</svg>
					<span className="sr-only">Context used</span>
					{fmt.format(used)} / {short(contextWindow)} context (
					{Math.round(context * 100)}%)
				</span>
			}
		</p>
	);
}
