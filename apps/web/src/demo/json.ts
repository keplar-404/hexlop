export type Data = typeof import("./data");

export const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json" },
	});
export const iso = (ms: number | null) =>
	ms === null ? null : new Date(ms).toISOString();
