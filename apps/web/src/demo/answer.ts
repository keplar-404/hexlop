import { type Data, iso, json } from "./json";
import { routineAnswer } from "./routines";

// A backend GET answered from the demo data, or undefined to let it through.
export function answer(
	d: Data,
	path: string,
	q: URLSearchParams,
): Response | undefined {
	const parts = path.split("/").filter(Boolean); // ["api", ...]
	const needs = (ri: number) =>
		d.approvals.filter((a) => a.routine === ri).length;
	const agentNeeds = (agentId: string) =>
		d.routines.reduce(
			(n, r, ri) => n + (r.agentId === agentId ? needs(ri) : 0),
			0,
		);

	if (path === "/api/chats")
		return json({
			chats: d.agents
				.map((a) => ({
					id: a.id,
					title: a.title,
					admin: a.admin,
					avatar: a.avatar,
					blurb: a.blurb,
					updatedAt: iso(d.updatedAt(a.id)),
					attention: agentNeeds(a.id),
					status: d.lastReply(a.id),
				}))
				.sort((a, b) => Number(b.admin) - Number(a.admin)),
		});
	if (parts[1] === "chats" && parts.length === 3) {
		const h = d.chatHistory(parts[2]);
		if (!h) return json({ error: "Not found" }, 404);
		// Like the backend: with ?after=, only the events past that line (the rest is cached).
		const after = q.get("after");
		return json(
			after === null
				? h
				: {
						...h,
						events: h.events.filter(
							(e) =>
								(e.meta as { position: { line: number } }).position.line >
								Number(after),
						),
					},
		);
	}
	if (path === "/api/groups")
		return json({
			groups: d.groups.map((g) => ({
				...g,
				updatedAt: iso(d.updatedAt(g.id)),
				attention: 0,
				status: d.lastReply(g.id),
				admin: d.agents[0].id,
			})),
		});
	if (path === "/api/files/list")
		return json({ files: d.filesOf(q.get("chatId") ?? "") });
	// A demo file's link: the public file itself.
	if (path === "/api/files") {
		const m = d.MEDIA[q.get("key") ?? ""];
		return m ? json({ url: m.url }) : json({ error: "Not found" }, 404);
	}
	return routineAnswer(d, path, parts, q, needs);
}
