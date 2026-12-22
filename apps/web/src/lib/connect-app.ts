import { api } from "@/lib/api";

// Starts connecting a Composio app: goes to its sign-in page. False when that could not start.
export async function connectApp(slug: string) {
	const res = await api.api.me.apps[":slug"].connect
		.$post({ param: { slug }, json: { returnTo: window.location.pathname } })
		.catch(() => undefined);
	const url = res?.ok ? (await res.json()).url : null;
	if (url) window.location.href = url;
	return !!url;
}
