const clean = (s: string) => s.replaceAll("\0", "").replace(/\p{Cs}/gu, "");

// Postgres refuses JSON with a NUL (a command that printed a binary file) or half an emoji (a text cut in
// the middle of one), and events are saved many at a time: one such text would lose all of them.
export function storable<T>(data: T): T {
	const json = JSON.stringify(data);
	if (!json || !/\\u(0000|d[89a-f])/i.test(json)) return data;
	return JSON.parse(json, (_key, v) => {
		if (typeof v === "string") return clean(v);
		if (!v || typeof v !== "object" || Array.isArray(v)) return v;
		return Object.fromEntries(
			Object.entries(v).map(([key, x]) => [clean(key), x]),
		);
	});
}
