"use client";

import { api } from "@/lib/api";

export type App = {
	slug: string;
	name: string;
	logo?: string;
	connected: boolean;
};

export type AppDetails = {
	slug: string;
	name: string;
	logo: string | null;
	description: string;
	connected: boolean;
	tools: { slug: string; name: string; description: string }[];
};

// Per page load; the backend caches the same data a day for everyone.
export const details = new Map<string, Promise<AppDetails>>();

export function getDetails(slug: string) {
	let p = details.get(slug);
	if (!p) {
		p = api.api.me.apps[":slug"].details
			.$get({ param: { slug } })
			.then(async (r) => {
				if (!r.ok) throw new Error(String(r.status));
				return (await r.json()) as AppDetails;
			});
		details.set(slug, p);
		p.catch(() => details.delete(slug));
	}
	return p;
}
