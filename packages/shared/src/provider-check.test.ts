import { expect, test } from "bun:test";
import { checkCredentials, fillUrl } from "./provider-check";
import { findProvider } from "./providers";

process.env.PROVIDER_KEY_SECRET = Buffer.alloc(32, 7).toString("base64");

const byId = (id: string) => {
	const p = findProvider(id);
	if (!p) throw new Error(id);
	return p;
};

test("a key form keeps the key secret and shows only 4 characters", () => {
	const r = checkCredentials(byId("openai"), { apiKey: " sk-abcdefgh1234 " });
	expect(r).toEqual({
		secret: { apiKey: "sk-abcdefgh1234" },
		config: {},
		hint: "…1234",
	});
	expect(
		checkCredentials(byId("openai"), { apiKey: "has space in it" }),
	).toHaveProperty("error");
	expect(checkCredentials(byId("openai"), {})).toHaveProperty("error");
});

test("vertex takes only a service account's email and key", () => {
	const sa = {
		type: "service_account",
		project_id: "my-project-1",
		client_email: "bot@my-project-1.iam.gserviceaccount.com",
		private_key:
			"-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n",
		private_key_id: "dropped",
	};
	const r = checkCredentials(byId("google-vertex"), {
		serviceAccount: JSON.stringify(sa),
		location: "us-central1",
	});
	if ("error" in r) throw new Error(r.error);
	expect(Object.keys(r.secret).sort()).toEqual(["client_email", "private_key"]);
	expect(r.config).toEqual({
		location: "us-central1",
		project: "my-project-1",
	});
	// external_account files would make Google's library read files.
	const ext = {
		type: "external_account",
		credential_source: { file: "/etc/passwd" },
	};
	expect(
		checkCredentials(byId("google-vertex"), {
			serviceAccount: JSON.stringify(ext),
			location: "us-central1",
			project: "my-project-1",
		}),
	).toHaveProperty("error");
});

test("custom endpoints must be public https, and template values can't move the URL", () => {
	const custom = byId("custom-mine");
	const ok = {
		name: "mine",
		baseURL: "https://api.example.com/v1",
		models: "a, b, a",
		contextWindow: "64000",
	};
	const r = checkCredentials(custom, ok);
	if ("error" in r) throw new Error(r.error);
	expect(r.config.models).toEqual(["a", "b"]);
	for (const baseURL of [
		"http://api.example.com",
		"https://127.0.0.1/v1",
		"https://localhost/v1",
		"https://metadata.google.internal/",
		"https://user:pw@api.example.com/",
		"https://api.example.com/?key=x",
	])
		expect(checkCredentials(custom, { ...ok, baseURL })).toHaveProperty(
			"error",
		);
	const cf = byId("cloudflare-workers-ai");
	expect(
		checkCredentials(cf, {
			CLOUDFLARE_ACCOUNT_ID: "evil.com/x?",
			apiKey: "k".repeat(20),
		}),
	).toHaveProperty("error");
	expect(fillUrl(cf.api ?? "", { CLOUDFLARE_ACCOUNT_ID: "abc123" })).toBe(
		"https://api.cloudflare.com/client/v4/accounts/abc123/ai/v1",
	);
});
