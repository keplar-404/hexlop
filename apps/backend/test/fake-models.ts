// Stand-ins for the file-opener and OpenRouter: a 13-page file whose last page can't be read.
import type { Page } from "@repo/shared/file-opener";

const PAGES: Record<number, string> = {
	1: "Maria Lopez works at Acme Ltd.",
	2: "Acme Ltd owns the Berlin plant.",
	12: "The invoice INV-7731 was paid late.",
};
const vectorOf = (text: string) =>
	Array.from({ length: 1024 }, (_, i) => (text.includes("plant") ? i % 7 : 1));

// The picture only says which page it is.
const drawn = (n: number): Page => ({
	image: n === 13 ? "" : `page-${n}`,
	text: "",
	blank: n !== 13 && !PAGES[n],
	page: n,
});

const LEASE = {
	blocks: [1, 3].map((page) => ({
		page,
		kind: "text",
		text: `Words on page ${page}.`,
	})),
	pictures: [2],
};

// The first call finds it full, as a busy day would.
export function fakeOpener() {
	let calls = 0;
	return Bun.serve({
		port: 0,
		async fetch(req) {
			if (calls++ === 0) return new Response("", { status: 503 });
			if (req.headers.get("authorization") !== "Bearer t")
				return new Response("", { status: 401 });
			if (req.url.endsWith("/open"))
				return Response.json(
					(await req.json()).name === "lease.docx"
						? LEASE
						: { pages: 13, converted: false },
				);
			const { start, count, url } = await req.json();
			// Its first picture stands on page 2.
			if (url.includes("lease.docx"))
				return Response.json({ pages: [drawn(2)] });
			const pages = Array.from({ length: count }, (_, i) => drawn(start + i));
			return Response.json({ pages });
		},
	});
}

const says = (answer: unknown) =>
	Response.json({
		choices: [
			{ message: { content: JSON.stringify(answer) }, finish_reason: "stop" },
		],
	});

// The facts model: two true facts and one it made up.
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

// `down`: what every call answers instead, while set.
export function fakeOpenRouter() {
	const real = globalThis.fetch;
	const state = {
		down: 0,
		stop: () => {
			globalThis.fetch = real;
		},
	};
	globalThis.fetch = (async (url: string, init?: RequestInit) => {
		if (!String(url).startsWith("https://openrouter.ai/"))
			return real(url, init);
		if (state.down) return new Response("", { status: state.down });
		const text = String(init?.body);
		const body = JSON.parse(text);
		if (String(url).endsWith("/embeddings")) {
			const input: string[] = Array.isArray(body.input[0])
				? body.input[0]
				: [body.input];
			return Response.json({
				data: input.map((t) => ({ embedding: vectorOf(t) })),
			});
		}
		const page = Number(text.match(/page-(\d+)/)?.[1]);
		if (!page)
			return says({
				facts: [works, link("Berlin plant"), link("Paris plant")],
				mentions: [],
			});
		return says({
			blocks: [
				{ kind: "title", text: `Page ${page}` },
				{ kind: "text", text: PAGES[page], box: [0, 0, 500, 500] },
			],
		});
	}) as typeof fetch;
	return state;
}
