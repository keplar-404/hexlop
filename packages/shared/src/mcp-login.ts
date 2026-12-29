import { z } from "zod";
import { publicFetch } from "./public-fetch";

const resource = z.object({ authorization_servers: z.array(z.url()).min(1) });
const login = z.object({ authorization_endpoint: z.url() });

async function read(url: string, get: typeof publicFetch) {
	const res = await get(url, {
		headers: { accept: "application/json" },
		signal: AbortSignal.timeout(5_000),
	}).catch(() => null);
	return res?.ok ? await res.json().catch(() => null) : null;
}

// Where an MCP server describes its sign-in. The server may name another address for it
// (RFC 9728); servers that name none describe it on their own.
export async function loginAddress(server: string, get = publicFetch) {
	const { origin, pathname } = new URL(server);
	const own = `${origin}/.well-known/oauth-authorization-server`;
	const named = `${origin}/.well-known/oauth-protected-resource`;
	const path = pathname.replace(/\/$/, "");
	const said =
		resource.safeParse(await read(named + path, get)).data ??
		(path ? resource.safeParse(await read(named, get)).data : undefined);
	if (!said) return own;
	const issuer = new URL(said.authorization_servers[0]);
	const base = issuer.pathname.replace(/\/$/, "");
	const places = [
		`${issuer.origin}/.well-known/oauth-authorization-server${base}`,
		`${issuer.origin}${base}/.well-known/openid-configuration`,
	];
	for (const place of places)
		if (login.safeParse(await read(place, get)).success) return place;
	return places[0];
}
