// Moves the live site to your own domain, with Cloudflare in front of Railway:
//   bun scripts/domain.ts example.com            shows the plan, changes nothing
//   bun scripts/domain.ts example.com --apply    does the next steps; run again until it says done
// Needs `railway login` + `railway link`, and CLOUDFLARE_API_TOKEN (docs/docs/architecture/scaling.md).
// The *.up.railway.app addresses keep working: webhooks and the agent's callbacks stay on them, so
// Cloudflare never challenges them or cuts them off after 125 seconds.
const [root, flag] = process.argv.slice(2);
if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(root ?? "") || /^www\./.test(root))
	throw new Error("Usage: bun scripts/domain.ts example.com [--apply]");
// biome-ignore lint/suspicious/noUndeclaredEnvVars: run by hand, not by turbo
const token = process.env.CLOUDFLARE_API_TOKEN;
const SITES = [
	{ service: "web", host: root },
	{ service: "backend", host: `api.${root}` },
];

// Free plan: 5 firewall rules, 1 rate limit (10 s window, path only), and the free managed rules (always on).
const path = "http.request.uri.path";
const scanners = ["/.env", "/.git", "/wp-", "/xmlrpc.php", "/phpmyadmin"];
const RULES = {
	http_request_firewall_custom: {
		description: "Block scanners",
		action: "block",
		expression: scanners
			.map((p) => `starts_with(${path}, "${p}")`)
			.join(" or "),
	},
	http_ratelimit: {
		description: "One address: at most 200 calls in 10 s",
		action: "block",
		expression: `starts_with(${path}, "/api/") or starts_with(${path}, "/eve/")`,
		ratelimit: {
			characteristics: ["cf.colo.id", "ip.src"],
			period: 10,
			requests_per_period: 200,
			mitigation_timeout: 10,
		},
	},
	http_request_dynamic_redirect: {
		description: "www to the bare domain",
		action: "redirect",
		expression: `http.host eq "www.${root}"`,
		action_parameters: {
			from_value: {
				status_code: 301,
				target_url: { expression: `concat("https://${root}", ${path})` },
				preserve_query_string: true,
			},
		},
	},
};
// "full", not "strict": Railway's docs warn that strict fails while a certificate renews.
// Accepted risk: Cloudflare doesn't check Railway's certificate, so someone in the network between
// the two could read traffic. Switch to "strict" if Railway drops that warning.
const SETTINGS = {
	ssl: "full",
	always_use_https: "on",
	min_tls_version: "1.2",
	websockets: "on",
};
const VARIABLES = [
	["backend", `WEB_URL=https://${root}`],
	["web", `NEXT_PUBLIC_API_URL=https://api.${root}`],
];

if (flag !== "--apply") {
	console.log(`Plan for ${root} (nothing changed):
1. Add ${root} to Cloudflare; you paste its 2 nameservers at Hostinger.
2. Railway domains: ${SITES.map((s) => `${s.host} -> ${s.service}`).join(", ")}; their DNS records in Cloudflare.
3. Cloudflare: ${JSON.stringify(SETTINGS)}; ${Object.values(RULES)
		.map((r) => r.description)
		.join("; ")}.
4. Railway variables: ${VARIABLES.map((v) => v.join(" ")).join(", ")} (both redeploy).
5. By hand: add https://${root} in Neon Console > Auth > Configuration > Domains.
Run again with --apply to start.`);
	process.exit(0);
}
if (!token) throw new Error("Set CLOUDFLARE_API_TOKEN first.");

const API = "https://api.cloudflare.com/client/v4";
// biome-ignore lint/suspicious/noExplicitAny: each endpoint has its own shape
async function cf(method: string, url: string, body?: object): Promise<any> {
	const res = await fetch(API + url, {
		method,
		headers: { authorization: `Bearer ${token}` },
		body: body && JSON.stringify(body),
	});
	const r = await res.json();
	if (!r.success)
		throw new Error(`${method} ${url}: ${JSON.stringify(r.errors)}`);
	return r.result;
}
function railway(...args: string[]) {
	const r = Bun.spawnSync(["railway", ...args]);
	if (r.exitCode !== 0)
		throw new Error(`railway ${args[0]}: ${r.stderr}${r.stdout}`);
	return r.stdout.toString();
}
const stop = (why: string): never => {
	console.log(`\nNot done yet: ${why}\nThen run this again.`);
	process.exit(0);
};

// 1. The zone
let [zone] = await cf("GET", `/zones?name=${root}`);
if (!zone) {
	const [account, second] = await cf("GET", "/accounts");
	if (second)
		throw new Error("This token sees several accounts: limit it to one.");
	zone = await cf("POST", "/zones", {
		name: root,
		account: { id: account.id },
		type: "full",
	});
}
if (zone.status !== "active")
	stop(
		`at Hostinger (Domains > ${root} > DNS / Nameservers) set ${zone.name_servers.join(" and ")}, and wait for Cloudflare's email (minutes to a day).`,
	);

// 2. Railway's domains and their records. Unproxied until Railway has its certificate.
async function record(
	type: string,
	name: string,
	content: string,
	proxied = false,
) {
	const found = await cf(
		"GET",
		`/zones/${zone.id}/dns_records?type=${type}&name=${name}`,
	);
	const same = found.find(
		(r: { content: string }) => type !== "TXT" || r.content.includes(content),
	);
	const body = { type, name, content, proxied, ttl: 1 };
	await (same
		? cf("PATCH", `/zones/${zone.id}/dns_records/${same.id}`, body)
		: cf("POST", `/zones/${zone.id}/dns_records`, body));
}
type Domain = {
	domain: string;
	status: {
		verified: boolean;
		certificateStatus: string;
		verificationDnsHost?: string;
		verificationToken?: string;
		dnsRecords: { fqdn: string; requiredValue: string; recordType: string }[];
	};
};
const Q = `query($p:String!,$e:String!,$s:String!){domains(projectId:$p,environmentId:$e,serviceId:$s){customDomains{domain status{verified certificateStatus verificationDnsHost verificationToken dnsRecords{fqdn requiredValue recordType}}}}}`;
const live = JSON.parse(railway("status", "--json"));
const env = live.environments.edges.find(
	(e: { node: { name: string } }) => e.node.name === "production",
).node.id;
const waiting: string[] = [];
for (const { service, host } of SITES) {
	const id = live.services.edges.find(
		(s: { node: { name: string } }) => s.node.name === service,
	).node.id;
	const read = () =>
		(
			JSON.parse(
				railway(
					"api",
					Q,
					"--var",
					`p=${live.id}`,
					"--var",
					`e=${env}`,
					"--var",
					`s=${id}`,
				),
			).data.domains.customDomains as Domain[]
		).find((d) => d.domain === host);
	if (!read()) railway("domain", host, "--service", service, "--json");
	const status = read()?.status;
	if (!status) throw new Error(`Railway did not add ${host}`);
	const ready = status.verified && status.certificateStatus.endsWith("VALID");
	for (const r of status.dnsRecords)
		if (r.recordType.endsWith("CNAME"))
			await record("CNAME", r.fqdn, r.requiredValue, ready);
	const { verificationDnsHost: at, verificationToken: txt } = status;
	if (at && txt)
		await record("TXT", at.endsWith(root) ? at : `${at}.${root}`, txt);
	console.log(host, ready ? "ready" : status.certificateStatus);
	if (!ready) waiting.push(host);
}
await record("AAAA", `www.${root}`, "100::", true);

// 3. Cloudflare's settings and rules
for (const [name, value] of Object.entries(SETTINGS))
	await cf("PATCH", `/zones/${zone.id}/settings/${name}`, { value });
// Only this script's own rules (found by description): any other rule in the zone stays.
const rulesets = `/zones/${zone.id}/rulesets`;
const sets = await cf("GET", rulesets);
for (const [phase, rule] of Object.entries(RULES)) {
	const set = sets.find(
		(s: { phase: string; kind: string }) =>
			s.phase === phase && s.kind === "zone",
	);
	if (!set) {
		const body = { name: "default", kind: "zone", phase, rules: [rule] };
		await cf("POST", rulesets, body);
		continue;
	}
	const { rules = [] } = await cf("GET", `${rulesets}/${set.id}`);
	const mine = rules.find(
		(r: { description?: string }) => r.description === rule.description,
	);
	const url = `${rulesets}/${set.id}/rules`;
	await (mine ? cf("PATCH", `${url}/${mine.id}`, rule) : cf("POST", url, rule));
}
if (waiting.length)
	stop(
		`Railway is still making certificates for ${waiting.join(", ")} (a few minutes).`,
	);

// 4. The app's own addresses, last: the old address stops being the app's from here.
for (const [service, pair] of VARIABLES)
	railway("variable", "set", pair, "--service", service);
console.log(
	`\nDone. Add https://${root} in Neon Console > Auth > Configuration > Domains, wait for both deploys, then sign in at https://${root}.`,
);
