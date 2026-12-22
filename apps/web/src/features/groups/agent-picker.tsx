"use client";

import { MAX_MEMBERS } from "@repo/shared/groups-input";
import { CheckIcon } from "lucide-react";
import { BotAvatar } from "@/components/bot-avatar";
import { FieldDescription } from "@/components/ui/field";
import { Toggle } from "@/components/ui/toggle";
import type { CachedListItem } from "@/lib/chat-cache";

// A group's members: toggle agents on and off, up to MAX_MEMBERS.
export function AgentPicker({
	choices,
	picked,
	setPicked,
}: {
	choices?: CachedListItem[];
	picked: string[];
	setPicked: React.Dispatch<React.SetStateAction<string[]>>;
}) {
	return choices?.length === 0 ? (
		<FieldDescription>
			No agents yet. Make one with New chat first.
		</FieldDescription>
	) : (
		<div className="flex flex-wrap gap-2">
			{choices?.map((a) => (
				<Toggle
					key={a.id}
					variant="outline"
					size="sm"
					pressed={picked.includes(a.id)}
					className="aria-pressed:border-primary aria-pressed:bg-primary/15 aria-pressed:text-foreground"
					onPressedChange={(on) =>
						setPicked((p) =>
							on
								? [...p, a.id].slice(0, MAX_MEMBERS)
								: p.filter((x) => x !== a.id),
						)
					}
				>
					<BotAvatar chatId={a.id} avatar={a.avatar} size={18} />
					<span className="max-w-40 truncate">{a.title}</span>
					{picked.includes(a.id) && <CheckIcon className="text-primary" />}
				</Toggle>
			))}
		</div>
	);
}
