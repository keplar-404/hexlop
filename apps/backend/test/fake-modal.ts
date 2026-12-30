// A stand-in for our models on Modal: a 13-page file whose last page can't be read.
type Args = { name: string; start: number; count: number; passages: string[] };
const PAGES: Record<number, string> = {
	1: "Maria Lopez works at Acme Ltd.",
	2: "Acme Ltd owns the Berlin plant.",
	12: "The invoice INV-7731 was paid late.",
};
const vectorOf = (text: string) =>
	Array.from({ length: 1024 }, (_, i) => (text.includes("plant") ? i % 7 : 1));

// Each piece of work is ready on the second look; page 13 can't be read.
export function fakeModal() {
	const work = new Map<string, { kind: string; args: Args; looks: number }>();
	const answer = (kind: string, a: Args) => {
		if (kind === "open") return { pages: 13, converted: false };
		if (kind === "embed") return { vectors: a.passages.map(vectorOf) };
		const pages = Array.from({ length: a.count }, (_, i) => a.start + i);
		return {
			blocks: pages.flatMap((page) =>
				PAGES[page]
					? [
							{ page, kind: "title", text: `# Page ${page}` },
							{ page, kind: "text", text: PAGES[page], box: [0, 0, 500, 500] },
						]
					: [],
			),
			gaps: pages.filter((p) => p === 13),
		};
	};
	return Bun.serve({
		port: 0,
		async fetch(req) {
			const [, path, id] = new URL(req.url).pathname.split("/");
			if (path === "start") {
				const key = `c${work.size}`;
				work.set(key, { kind: id, args: await req.json(), looks: 0 });
				return Response.json({ id: key });
			}
			if (path === "result") {
				const w = work.get(id);
				if (!w) return new Response("", { status: 404 });
				if (w.looks++ < 1) return Response.json({}, { status: 202 });
				return Response.json(answer(w.kind, w.args));
			}
			if (path === "busy") return new Response("", { status: 429 });
			const body = await req.json();
			if (path === "query")
				return Response.json({ vector: vectorOf(body.query) });
			if (path === "rerank")
				return Response.json({
					scores: body.texts.map((t: string) => (t.includes("plant") ? 5 : 0)),
				});
			// The facts model: one true fact and one it made up.
			const link = (to: string) => ({
				n: 1,
				from: { name: "Acme Ltd", kind: "company" },
				label: "owns",
				to: { name: to, kind: "place" },
			});
			const works = {
				n: 0,
				from: { name: "Maria Lopez", kind: "person" },
				label: "works at",
				to: { name: "Acme Ltd", kind: "company" },
			};
			const content = JSON.stringify({
				facts: [works, link("Berlin plant"), link("Paris plant")],
				mentions: [],
			});
			return Response.json({ choices: [{ message: { content } }] });
		},
	});
}
