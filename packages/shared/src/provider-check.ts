import { isIP } from "node:net";
import {
	type Config,
	fieldsOf,
	MODEL_NAME,
	RULES,
	type Saved,
	TOKEN,
	VAR,
} from "./provider-fields";
import type { CatalogProvider } from "./providers";

export function baseUrlError(raw: string): string | null {
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return "That isn't a URL.";
	}
	if (url.protocol !== "https:") return "Use an https:// URL.";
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

function serviceAccount(raw: string) {
	if (raw.length > 20_000) return null;
	let j: unknown;
	try {
		j = JSON.parse(raw);
	} catch {
		return null;
	}
	const o = j as Record<string, unknown>;
	// external_account files make Google auth read files or call URLs.
	if (
		o?.type !== "service_account" ||
		typeof o.client_email !== "string" ||
		!/^[^\s@]+@[^\s@]+\.iam\.gserviceaccount\.com$/.test(o.client_email) ||
		typeof o.private_key !== "string" ||
		!o.private_key.startsWith("-----BEGIN PRIVATE KEY-----")
	)
		return null;
	return {
		client_email: o.client_email,
		private_key: o.private_key,
		project: typeof o.project_id === "string" ? o.project_id : "",
	};
}

export function checkCredentials(
	p: CatalogProvider,
	input: Record<string, unknown>,
): Saved | { error: string; field?: string } {
	const secret: Record<string, string> = {};
	const config: Config = {};
	for (const f of fieldsOf(p)) {
		const raw = input[f.name];
		const v = typeof raw === "string" ? raw.trim() : "";
		if (!v) {
			if (f.optional) continue;
			return { error: `${f.label} is required.`, field: f.name };
		}
		if (f.type === "secret") {
			if (!TOKEN.test(v))
				return { error: `That doesn't look like a ${f.label}.`, field: f.name };
			secret[f.name] = v;
		} else if (f.type === "json") {
			const sa = serviceAccount(v);
			if (!sa)
				return {
					error:
						"Paste a service account key file (JSON, type service_account).",
					field: f.name,
				};
			secret.client_email = sa.client_email;
			secret.private_key = sa.private_key;
			if (sa.project && !input.project) config.project = sa.project;
		} else if (f.type === "list") {
			const list = [...new Set(v.split(/[\s,]+/).filter(Boolean))];
			if (
				!list.length ||
				list.length > 50 ||
				!list.every((m) => MODEL_NAME.test(m))
			)
				return {
					error: "List up to 50 names, separated by commas.",
					field: f.name,
				};
			config[f.name] = list;
		} else if (f.type === "number") {
			const n = Number(v);
			if (!Number.isInteger(n) || n < 4_000 || n > 10_000_000)
				return {
					error: "A whole number of tokens, 4,000 to 10,000,000.",
					field: f.name,
				};
			config[f.name] = n;
		} else {
			const rule = RULES[f.name];
			const bad = rule ? rule(v) : VAR.test(v) ? null : "Not a valid value.";
			if (bad) return { error: bad, field: f.name };
			config[f.name] = v;
		}
	}
	if (p.kind === "vertex" && !config.project)
		return { error: "Project ID is required.", field: "project" };
	if (p.kind === "vertex" && RULES.project(String(config.project)))
		return { error: "Not a project ID.", field: "project" };
	// The hint shows at most the secret's last 4 characters.
	const main = secret.apiKey ?? secret.secretAccessKey;
	const hint = main
		? `…${main.slice(-4)}`
		: String(config.project ?? config.name ?? "saved");
	return { secret, config, hint };
}

export const fillUrl = (url: string, config: Config) =>
	url.replace(/\$\{(\w+)\}/g, (_, k: string) => {
		const v = String(config[k] ?? "");
		if (!VAR.test(v)) throw new Error(`Missing ${k}`);
		return v;
	});
