import { baseUrlError } from "./provider-check";
import type { CatalogProvider } from "./providers";

// ---- Provider form fields

export type Field = {
	name: string;
	label: string;
	type: "secret" | "json" | "text" | "list" | "number";
	optional?: true;
	placeholder?: string;
};

export type Config = Record<string, string | number | string[]>;

export type Saved = {
	secret: Record<string, string>;
	config: Config;
	hint: string;
};

export const label = (v: string) =>
	v
		.toLowerCase()
		.split("_")
		.map((w) => w[0].toUpperCase() + w.slice(1))
		.join(" ");

export function fieldsOf(p: CatalogProvider): Field[] {
	const key: Field = { name: "apiKey", label: "API key", type: "secret" };
	switch (p.kind) {
		case "key":
			return [key];
		case "template":
			return [
				...(p.vars ?? []).map(
					(v): Field => ({ name: v, label: label(v), type: "text" }),
				),
				key,
			];
		case "bedrock":
			return [
				{
					name: "region",
					label: "AWS region",
					type: "text",
					placeholder: "us-east-1",
				},
				{ name: "accessKeyId", label: "Access key ID", type: "secret" },
				{ name: "secretAccessKey", label: "Secret access key", type: "secret" },
			];
		case "vertex":
			return [
				{
					name: "serviceAccount",
					label: "Service account key (JSON)",
					type: "json",
				},
				{
					name: "location",
					label: "Location",
					type: "text",
					placeholder: "us-central1",
				},
				{
					name: "project",
					label: "Project ID",
					type: "text",
					optional: true,
					placeholder: "From the JSON when empty",
				},
			];
		case "azure":
			return [
				{ name: "resourceName", label: "Resource name", type: "text" },
				key,
				{
					name: "models",
					label: "Deployment names",
					type: "list",
					placeholder: "gpt-5, my-deployment",
				},
				CONTEXT,
			];
		case "custom":
			return [
				{
					name: "name",
					label: "Name",
					type: "text",
					placeholder: "my-server",
				},
				{
					name: "baseURL",
					label: "Base URL",
					type: "text",
					placeholder: "https://api.example.com/v1",
				},
				{ ...key, optional: true },
				{
					name: "models",
					label: "Model names",
					type: "list",
					placeholder: "llama-4-70b, qwen3-32b",
				},
				CONTEXT,
			];
	}
}

const CONTEXT: Field = {
	name: "contextWindow",
	label: "Context window (tokens)",
	type: "number",
	placeholder: "128000",
};

export const TOKEN = /^\S{8,4000}$/;

export const MODEL_NAME = /^[\w.:@/-]{1,200}$/;

export const RULES: Record<string, (v: string) => string | null> = {
	region: (v) =>
		/^[a-z]{2}(-[a-z]+)+-\d{1,2}$/.test(v) ? null : "Not an AWS region.",
	location: (v) =>
		/^[a-z][a-z0-9-]{1,39}$/.test(v) ? null : "Not a Google Cloud location.",
	project: (v) =>
		/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(v) ? null : "Not a project ID.",
	resourceName: (v) =>
		/^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(v)
			? null
			: "A resource name is letters, digits and hyphens.",
	name: (v) =>
		/^[a-z][a-z0-9-]{1,29}$/.test(v)
			? null
			: "Lowercase letters, digits and hyphens, starting with a letter.",
	baseURL: baseUrlError,
};

// Template values go into a URL: one host label or path part only.
export const VAR = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/;
