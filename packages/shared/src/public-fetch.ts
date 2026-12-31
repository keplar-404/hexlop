// Fetch only public https servers: the address is checked, then pinned for the connection itself,
// so a DNS answer can't switch to a private address in between (DNS rebinding). No redirects.
// Used for user-supplied endpoints (own model keys) by the agent and the backend.
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import { lookup } from "node:dns/promises";
import { BlockList, isIP, type LookupFunction } from "node:net";

// ---- Custom endpoints: block private addresses at connect time (SSRF)
const PRIVATE = new BlockList();
for (const [net, bits] of [
	["0.0.0.0", 8],
	["10.0.0.0", 8],
	["100.64.0.0", 10],
	["127.0.0.0", 8],
	["169.254.0.0", 16],
	["172.16.0.0", 12],
	["192.0.0.0", 24],
	["192.168.0.0", 16],
	["198.18.0.0", 15],
	["224.0.0.0", 3],
] as const)
	PRIVATE.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [
	["::", 127],
	["fc00::", 7],
	["fe80::", 10],
	["ff00::", 8],
	["64:ff9b::", 96],
] as const)
	PRIVATE.addSubnet(net, bits, "ipv6");

const isPrivate = (address: string, family: number) =>
	PRIVATE.check(address, family === 6 ? "ipv6" : "ipv4");

export async function isPublicHost(host: string) {
	const bare = host.replace(/^\[|\]$/g, "");
	const addrs = isIP(bare)
		? [{ address: bare, family: isIP(bare) }]
		: await lookup(bare, { all: true }).catch(() => []);
	return addrs.length > 0 && !addrs.some((a) => isPrivate(a.address, a.family));
}

export const publicLookup = ((host, options, callback) =>
	dnsLookup(host, { ...options, all: true }, (err, addrs) => {
		if (err) return callback(err, "", 0);
		if (!addrs.length || addrs.some((a) => isPrivate(a.address, a.family)))
			return callback(
				Object.assign(new Error(`${host} is not a public address`), {
					code: "EPRIVATE",
				}),
				"",
				0,
			);
		if (options.all) return (callback as AllCallback)(null, addrs);
		callback(null, addrs[0].address, addrs[0].family);
	})) as LookupFunction;
type AllCallback = (err: null, addrs: LookupAddress[]) => void;

let pinned: import("undici").Agent | undefined;
// The second check, at the connection itself. By file: Bun swaps plain "undici" for its own, which
// ignores `dispatcher` and so would skip the check without a word.
export async function pinnedFetch(
	input: RequestInfo | URL,
	init?: RequestInit,
): Promise<Response> {
	const { Agent, fetch } = await import("undici/index.js");
	// undici passes every tls.connect option, so `lookup` applies.
	pinned ??= new Agent({ connect: { lookup: publicLookup } });
	return (await fetch(input as Parameters<typeof fetch>[0], {
		...(init as Parameters<typeof fetch>[1]),
		redirect: "error",
		dispatcher: pinned,
	})) as unknown as Response;
}

export const publicFetch = async (
	input: RequestInfo | URL,
	init?: RequestInit,
): Promise<Response> => {
	const url = new URL(input instanceof Request ? input.url : String(input));
	if (url.protocol !== "https:" || !(await isPublicHost(url.hostname)))
		throw new Error("That endpoint isn't a public https address.");
	return pinnedFetch(input, init);
};
