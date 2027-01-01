"use client";

import { api } from "@/lib/api";
import { SharedPage } from "./shared-page";

export const MemorySettings = () => (
	<SharedPage
		title="Memory"
		about="Preferences and facts the assistant has saved about you, one per line. It reads this at the start of every reply."
		route={api.api.me.memory}
		status={(saved) => {
			const facts = saved.split("\n").filter(Boolean).length;
			return `${facts} ${facts === 1 ? "fact" : "facts"} saved`;
		}}
		empty="Nothing saved yet. Tell the assistant your preferences in a chat, or click Edit to add them here."
	/>
);
