import { expect, test } from "bun:test";
import { defaultModelId } from "./models";
import {
	ADAPTED_NPM,
	catalog,
	checkCredentials,
	decryptKey,
	EFFORTS,
	encryptKey,
	fillUrl,
	findProvider,
	modelRef,
	ownMedia,
	parseMediaRef,
	parseRef,
	providerModels,
	resolveModel,
} from "./providers";

process.env.PROVIDER_KEY_SECRET = Buffer.alloc(32, 7).toString("base64");

test("a key decrypts only for the same user and provider", () => {
	const sealed = encryptKey("u1", "openai", "sk-test-123");
	expect(sealed).not.toContain("sk-test");
	expect(decryptKey("u1", "openai", sealed)).toBe("sk-test-123");
	expect(() => decryptKey("u2", "openai", sealed)).toThrow();
	expect(() => decryptKey("u1", "anthropic", sealed)).toThrow();
	expect(encryptKey("u1", "openai", "k")).not.toBe(
		encryptKey("u1", "openai", "k"),
	);
});

test("refs resolve to catalog models, or text-only live ones", () => {
	const p = catalog[0];
	const m = p.models[0];
	const hit = parseRef(modelRef(p.id, m.id));
	expect(hit?.model.id).toBe(m.id);
	// Not in the catalog: a live-list id, text only; the agent still checks the user's list.
	expect(parseRef(modelRef(p.id, "not-a-model"))?.model.vision).toBe(false);
	expect(parseRef("byok:nope/x")).toBeNull();
	expect(parseRef("anthropic/claude-sonnet-5.5")).toBeNull();
	expect(resolveModel("byok:nope/x").id).toBe(defaultModelId);
	expect(resolveModel(modelRef(p.id, m.id)).contextWindow).toBe(
		m.contextWindow,
	);
});

test("the catalog only uses adapted packages and eve's efforts", () => {
	expect(catalog.length).toBeGreaterThan(0);
	for (const p of catalog) {
		expect(ADAPTED_NPM).toContain(p.npm);
		if (p.npm === "@ai-sdk/openai-compatible")
			expect(p.api).toStartWith("https://");
		for (const m of p.models) {
			expect(m.contextWindow).toBeGreaterThan(0);
			for (const e of m.efforts ?? []) expect(EFFORTS).toContain(e);
		}
	}
});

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

test("user-named models resolve as text-only, pdf-less options", () => {
	const o = resolveModel("byok:custom-mine/llama-4");
	expect(o.id).toBe("byok:custom-mine/llama-4");
	expect(o.vision).toBe(false);
	expect(o.pdf).toBe(false);
});

test("after a rotation the previous master key still opens old rows", () => {
	const old = process.env.PROVIDER_KEY_SECRET;
	const sealed = encryptKey("u1", "openai", "sk-old");
	process.env.PROVIDER_KEY_SECRET = Buffer.alloc(32, 9).toString("base64");
	expect(() => decryptKey("u1", "openai", sealed)).toThrow();
	process.env.PROVIDER_KEY_SECRET_PREVIOUS = old;
	expect(decryptKey("u1", "openai", sealed)).toBe("sk-old");
	process.env.PROVIDER_KEY_SECRET = old;
	delete process.env.PROVIDER_KEY_SECRET_PREVIOUS;
});

test("your-key media refs pass only for allowed providers and models", () => {
	// Image: OpenAI/xAI from the fixed list; OpenRouter any image model id.
	expect(parseMediaRef("image", "byok:openai/gpt-image-2")?.model).toBe(
		"gpt-image-2",
	);
	expect(parseMediaRef("image", "byok:openai/gpt-4o")).toBeNull();
	expect(
		parseMediaRef("image", "byok:openrouter/google/gemini-3.1-flash-image"),
	).not.toBeNull();
	expect(parseMediaRef("image", "byok:openrouter/x; rm -rf")).toBeNull();
	expect(parseMediaRef("image", "byok:anthropic/claude-sonnet-5")).toBeNull();
	expect(parseMediaRef("image", "openai/gpt-image-2")).toBeNull();
	// Video: only our priced ids, only on an OpenRouter key.
	expect(
		parseMediaRef("video", "byok:openrouter/google/veo-3.1-lite"),
	).not.toBeNull();
	expect(parseMediaRef("video", "byok:openrouter/evil/model")).toBeNull();
	expect(parseMediaRef("video", "byok:openai/google/veo-3.1-lite")).toBeNull();
	// Vision: a catalog model that reads images; a text-only one fails.
	const openai = ownMedia(["openai"]).image[0].id;
	expect(openai).toBe("byok:openai/gpt-image-2");
	expect(parseMediaRef("vision", "byok:custom-x/llama")).toBeNull();
	expect(parseMediaRef("vision", 42)).toBeNull();
	expect(ownMedia(["openrouter"]).video).toHaveLength(4);
	expect(ownMedia([]).liveImage).toBeNull();
});

test("a provider's live list adds newer models; only listed ids run", () => {
	const ds = catalog.find((p) => p.id === "deepseek");
	if (!ds) throw new Error("no deepseek");
	const merged = providerModels(ds, { live: ["deepseek-v5-chat", "bad id!"] });
	expect(merged.map((m) => m.id)).toContain("deepseek-v5-chat");
	expect(merged.map((m) => m.id)).not.toContain("bad id!");
	// Unknown metadata: text only, so the vision picker never offers it.
	expect(merged.find((m) => m.id === "deepseek-v5-chat")?.vision).toBe(false);
	expect(providerModels(ds, {}).length).toBe(ds.models.length);
	expect(parseRef("byok:deepseek/deepseek-v5-chat")?.model.id).toBe(
		"deepseek-v5-chat",
	);
	expect(parseRef("byok:deepseek/x y")).toBeNull();
	expect(parseMediaRef("vision", "byok:deepseek/deepseek-v5-chat")).toBeNull();
});
