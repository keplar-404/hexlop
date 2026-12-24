import { appName } from "@/features/routines/timing";
import { type App, logoOf } from "./prompt-sources";

// "SEND_EMAIL" to "Send email".
const plain = (slug: string) => {
	const words = slug.replaceAll("_", " ").toLowerCase();
	return words.charAt(0).toUpperCase() + words.slice(1);
};

// Composio's own helper in plain words, without its name.
export const helperAction = (tool: string) =>
	tool.startsWith("apps__COMPOSIO_")
		? `${plain(tool.slice("apps__COMPOSIO_".length))} in your apps`
		: undefined;

// "GMAIL_SEND_EMAIL" is the action "Send email" of the app Gmail. An app's own slug can hold an
// underscore (microsoft_teams), so a connected app that fits wins over the first word.
function appAction(slug: string, connected: App[]) {
	const app = connected
		.filter((a) => slug.startsWith(`${a.slug.toUpperCase()}_`))
		.sort((a, b) => b.slug.length - a.slug.length)[0];
	const id = app?.slug ?? slug.split("_")[0].toLowerCase();
	return {
		app: app?.logo
			? app
			: {
					slug: id,
					name: app?.name ?? appName(id),
					logo: logoOf(id),
					connected: !!app,
				},
		words: plain(slug.slice(id.length + 1)),
	};
}

// The apps some tool calls use, and what they do in plain words. Composio's own helpers and the
// user's custom servers have no app logo: they keep the tool's icon.
export function appActions(slugs: string[], connected: App[]) {
	const found = slugs
		.map((s) => s.toUpperCase())
		.filter((s) => s.includes("_") && !/^(COMPOSIO|CUSTOM)_/.test(s))
		.map((s) => appAction(s, connected));
	const apps = [...new Map(found.map((f) => [f.app.slug, f.app])).values()];
	const more = found.length - 1;
	return {
		apps,
		action: found.length
			? `${found[0].words} in ${found[0].app.name}${more > 0 ? ` and ${more} more` : ""}`
			: undefined,
	};
}
