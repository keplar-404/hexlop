import { isIP } from "node:net";

// A user-typed https URL, or why it was refused.
export function httpsUrl(raw: string): URL | string {
	try {
		const url = new URL(raw);
		return url.protocol === "https:" ? url : "Use an https:// URL.";
	} catch {
		return "That isn't a URL.";
	}
}

// A custom model endpoint: a public domain name with nothing secret in the URL.
export function baseUrlError(raw: string): string | null {
	const url = httpsUrl(raw);
	if (typeof url === "string") return url;
	if (url.username || url.password || url.search || url.hash)
		return "Use the plain base URL, with no key, query or #.";
	const host = url.hostname.replace(/^\[|\]$/g, "");
	if (
		isIP(host) ||
		/^localhost$|\.(localhost|local|internal|lan|home|corp)$/i.test(host) ||
		!host.includes(".")
	)
		return "Use the server's public domain name.";
	return null;
}
