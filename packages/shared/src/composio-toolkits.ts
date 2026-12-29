import { type McpAuth, refusal } from "./mcp";
import { loginAddress } from "./mcp-login";

// ---- Composio Custom MCP API (v3.1); the SDK has no methods for it.
const API = "https://backend.composio.dev/api/v3.1";

export class ComposioError extends Error {}

async function call(path: string, init?: RequestInit) {
	const res = await fetch(`${API}${path}`, {
		...init,
		signal: AbortSignal.timeout(30_000),
		headers: {
			"x-api-key": process.env.COMPOSIO_API_KEY ?? "",
			"content-type": "application/json",
		},
	});
	const body = (await res.json().catch(() => null)) as Record<
		string,
		unknown
	> | null;
	return { status: res.status, body };
}

const SCHEMES = {
	NO_AUTH: "none",
	API_KEY: "key",
	DCR_OAUTH: "oauth",
} as const;

export async function ensureToolkit(
	o: { name: string; url: string; auth: McpAuth; header?: string },
	loginOf = loginAddress,
): Promise<{ slug: string; auth: McpAuth }> {
	const header = o.header ?? "Authorization";
	const scheme =
		o.auth === "key"
			? {
					mode: "API_KEY",
					headers: {
						[header]: /^authorization$/i.test(header)
							? "Bearer {{generic_api_key}}"
							: "{{generic_api_key}}",
					},
				}
			: o.auth === "oauth"
				? {
						mode: "DCR_OAUTH",
						discovery_url: await loginOf(o.url),
					}
				: { mode: "NO_AUTH" };
	const make = () =>
		call("/custom/toolkits", {
			method: "POST",
			body: JSON.stringify({
				name: o.name,
				mcp_url: o.url,
				auth_schemes: [scheme],
				user_id: "all",
			}),
		});
	let r = await make();
	if (r.status === 409) {
		const found = await findToolkit(o.url);
		if (found) return found;
		if (await clearLeftover(r.body)) r = await make();
	}
	if (r.status === 200 && typeof r.body?.slug === "string")
		return { slug: r.body.slug, auth: o.auth };
	// Composio may keep a refused toolkit; delete it so re-adds don't reuse it.
	if (r.status === 400) {
		const orphan = await findToolkit(o.url).catch(() => null);
		if (orphan) await deleteToolkit(orphan.slug).catch(() => {});
	}
	const message = (r.body?.error as { message?: unknown } | undefined)?.message;
	throw new ComposioError(
		r.status === 400 && typeof message === "string"
			? refusal(o.auth, message)
			: "Composio couldn't add the server. Check the URL and try again.",
	);
}

// A refused try can leave a hidden toolkit that keeps its URL taken; deleting it frees the URL.
// Only one Composio itself can't find: a toolkit that exists may be another user's.
async function clearLeftover(body: Record<string, unknown> | null) {
	const slug = /\bCUSTOM_[A-Z0-9_]+/.exec(JSON.stringify(body))?.[0];
	if (!slug || (await call(`/toolkits/${slug}`)).status !== 404) return false;
	await deleteToolkit(slug);
	return true;
}

async function findToolkit(url: string) {
	const r = await call("/toolkits?type=custom&limit=1000");
	type Item = {
		slug: string;
		auth_schemes?: string[];
		meta?: { app_url?: string };
	};
	const hit = ((r.body?.items as Item[] | undefined) ?? []).find(
		(t) => t.meta?.app_url === url,
	);
	if (!hit) return null;
	const mode = hit.auth_schemes?.[0] as keyof typeof SCHEMES | undefined;
	return {
		slug: hit.slug.toUpperCase(),
		auth: (mode && SCHEMES[mode]) ?? ("none" as McpAuth),
	};
}

export async function deleteToolkit(slug: string) {
	const r = await call(`/custom/toolkits/${encodeURIComponent(slug)}`, {
		method: "DELETE",
	});
	if (r.status !== 200 && r.status !== 404)
		throw new ComposioError("Composio couldn't delete the server.");
}

export async function toolkitTools(slug: string) {
	const r = await call(
		`/tools?toolkit_slug=${encodeURIComponent(slug)}&toolkit_versions=latest&limit=100`,
	);
	type Tool = {
		slug: string;
		description?: string;
		input_parameters?: {
			properties?: Record<string, { type?: string }>;
			required?: string[];
		};
	};
	return ((r.body?.items as Tool[] | undefined) ?? []).map((t) => {
		const p = t.input_parameters;
		const inputs = Object.entries(p?.properties ?? {})
			.map(
				([k, v]) =>
					`${k}${p?.required?.includes(k) ? "*" : ""}: ${v.type ?? "any"}`,
			)
			.join(", ");
		return {
			slug: t.slug,
			description: (t.description ?? "").split("\n")[0].slice(0, 200),
			inputs: inputs.slice(0, 400),
		};
	});
}
