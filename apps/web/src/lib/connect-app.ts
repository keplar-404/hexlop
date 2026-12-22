import { api } from "@/lib/api";
import { dropApps } from "@/lib/apps-store";

// Starts connecting a Composio app: goes to its sign-in page. False when that could not start.
export async function connectApp(slug: string) {
	const res = await api.api.me.apps[":slug"].connect
		.$post({ param: { slug }, json: { returnTo: window.location.pathname } })
		.catch(() => undefined);
	const url = res?.ok ? (await res.json()).url : null;
	if (url) {
		dropApps(); // the app list changes once the sign-in finishes
		window.location.href = url;
	}
	return !!url;
}
