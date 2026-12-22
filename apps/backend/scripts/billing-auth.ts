import { call, check, victim } from "./billing-kit";

export async function authAndInput() {
	// --- 1. Auth and input validation
	check(
		"checkout without login → 401",
		(
			await call("/api/billing/checkout", {
				method: "POST",
				body: '{"item":"pack"}',
				auth: false,
			})
		).status === 401,
	);
	check(
		"checkout with a forged token → 401",
		(
			await call("/api/billing/checkout", {
				method: "POST",
				body: '{"item":"pack"}',
				headers: {
					authorization: "Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ4In0.",
				},
			})
		).status === 401,
	);
	for (const bad of [
		'{"item":"basic"}',
		'{"item":"free"}',
		'{"item":"pack","item":"x"}',
		'{"item":["pack"]}',
		"{}",
		"not json",
		'{"item":"PACK"}',
	])
		check(
			`checkout body ${bad} → 400`,
			(await call("/api/billing/checkout", { method: "POST", body: bad }))
				.status === 400,
		);
	check(
		"checkout with a 70 KB body → 413",
		(
			await call("/api/billing/checkout", {
				method: "POST",
				body: JSON.stringify({ item: "pack", x: "a".repeat(70_000) }),
			})
		).status === 413,
	);
	check(
		"change to an unknown plan → 400",
		(
			await call("/api/billing/change", {
				method: "POST",
				body: '{"plan":"ultra"}',
			})
		).status === 400,
	);
	check(
		"admin view as a normal user → 404",
		(await call("/api/billing/admin/payments?user=x")).status === 404,
	);
	check(
		"test payments off → 404",
		(
			await call("/api/me/test-payments", {
				method: "POST",
				body: '{"item":"pack"}',
			})
		).status === 404,
	);

	// Smuggling a userId: the checkout's metadata must still be the caller's own id.
	const smug = await call("/api/billing/checkout", {
		method: "POST",
		body: JSON.stringify({
			item: "pack",
			userId: victim,
			metadata: { userId: victim },
		}),
	});
	const smugUrl = smug.ok ? ((await smug.json()) as { url: string }).url : "";
	let smugMeta: unknown = null;
	if (smugUrl) {
		const ch = smugUrl.match(/ch_[A-Za-z0-9]+/)?.[0];
		const r = await fetch(
			`https://sandbox-api.whop.com/api/v1/checkout_configurations/${ch}`,
			{ headers: { authorization: `Bearer ${process.env.WHOP_API_KEY}` } },
		);
		smugMeta = ((await r.json()) as { metadata?: { userId?: string } })
			.metadata;
	}
	check(
		"extra userId in the checkout body is ignored",
		!!smugUrl && (smugMeta as { userId?: string })?.userId !== victim,
		JSON.stringify(smugMeta),
	);
}
