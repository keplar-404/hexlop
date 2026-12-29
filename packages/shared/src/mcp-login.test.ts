import { expect, test } from "bun:test";
import { loginAddress } from "./mcp-login";

test("the sign-in address is the one the server names, or its own", async () => {
	const site = (pages: Record<string, unknown>) => async (url: unknown) =>
		String(url) in pages
			? Response.json(pages[String(url)])
			: new Response("", { status: 404 });
	const at = "https://login.com/.well-known/oauth-authorization-server/auth/v1";
	expect(
		await loginAddress(
			"https://acme.com/mcp",
			site({
				"https://acme.com/.well-known/oauth-protected-resource/mcp": {
					authorization_servers: ["https://login.com/auth/v1"],
				},
				[at]: { authorization_endpoint: "https://login.com/authorize" },
			}),
		),
	).toBe(at);
	expect(await loginAddress("https://acme.com/mcp", site({}))).toBe(
		"https://acme.com/.well-known/oauth-authorization-server",
	);
});
