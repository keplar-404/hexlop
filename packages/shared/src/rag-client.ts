// Our models on Modal (rag/ in this repo): opening and reading files, embedding, re-ranking.
import type { Block } from "./library-split";

const RAG = () => process.env.RAG_URL?.replace(/\/$/, "");
export const ragReady = () =>
	!!RAG() && !!process.env.MODAL_KEY && !!process.env.MODAL_SECRET;

async function call(path: string, body: unknown, timeoutMs: number) {
	if (!ragReady()) throw new Error("The library's models are not set up.");
	const res = await fetch(`${RAG()}${path}`, {
		method: body === undefined ? "GET" : "POST",
		headers: {
			"Modal-Key": process.env.MODAL_KEY ?? "",
			"Modal-Secret": process.env.MODAL_SECRET ?? "",
			"content-type": "application/json",
		},
		body: body === undefined ? undefined : JSON.stringify(body),
		signal: AbortSignal.timeout(timeoutMs),
	});
	if (!res.ok) throw new Error(`Modal ${path}: ${res.status}`);
	return { status: res.status, data: await res.json() };
}

type Work = {
	open: {
		in: { url: string; name: string; put: string; password?: string };
		out:
			| { pages: number; converted: boolean }
			| { blocks: Block[] }
			| { error: "password" | "unreadable" | "too-big" };
	};
	read: {
		in: {
			url: string;
			name: string;
			start: number;
			count: number;
		};
		out: { blocks: Block[]; gaps: number[] };
	};
	embed: { in: { passages: string[] }; out: { vectors: number[][] } };
};

// Long work: start it, then ask for the result by id. A restart of ours loses nothing.
export const startWork = async <K extends keyof Work>(
	kind: K,
	args: Work[K]["in"],
) => (await call(`/start/${kind}`, args, 30_000)).data.id as string;

export async function workResult<K extends keyof Work>(
	_kind: K,
	id: string,
): Promise<Work[K]["out"] | null> {
	const r = await call(`/result/${encodeURIComponent(id)}`, undefined, 30_000);
	return r.status === 202 ? null : r.data;
}

// The first question after a quiet time wakes the GPU, which is worth waiting for; after this the search goes on without it.
const PATIENCE = 45_000;
export const embedQuery = async (query: string) =>
	(await call("/query", { query }, PATIENCE)).data.vector as number[];
export const rerank = async (query: string, texts: string[]) =>
	(await call("/rerank", { query, texts }, PATIENCE)).data.scores as number[];
// Starts the search GPU before the first question; nobody waits for it.
export const wakeSearch = () =>
	ragReady() ? call("/wake", {}, 5_000).catch(() => {}) : undefined;
