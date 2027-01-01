"use client";

import { api } from "@/lib/api";
import { SharedPage } from "./shared-page";

const STARTER = `Business:
What we sell and prices:
Our customers:
Area and opening hours:
Rules (discounts, refunds, what we never promise):
How I write (greeting, sign-off, words I never use):
`;

export const BusinessSettings = () => (
	<SharedPage
		title="Your business"
		about="What every one of your agents knows about your business, in chats and routines. Never put passwords or account numbers here."
		route={api.api.me.business}
		status={(saved) => (saved ? "Used by all your agents" : "Nothing here yet")}
		empty="Click Edit to describe your business, or ask any agent: “Interview me about my business and save it.”"
		starter={STARTER}
	/>
);
