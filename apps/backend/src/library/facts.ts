// Finds who and what a file talks about and links them. The model runs on Modal.
import { libraryLink, libraryNode, libraryPassage } from "@repo/shared/library";
import { checkFacts, FACTS_PROMPT, normName } from "@repo/shared/library-facts";
import { modalLlm } from "@repo/shared/modal-llm";
import { and, asc, eq, gte, inArray, lt } from "drizzle-orm";
import { db } from "../db";
import { afterFacts } from "./finish";
import { markDone, type Step } from "./work";

const MODEL = "Qwen/Qwen4-35B-A3B";
// Hundreds of files at once meet the model's limit: they wait their turn this long.
const BUSY_MS = 2 * 60 * 60_000;

async function ask(text: string) {
	const { baseURL, apiKey } = modalLlm("qwen4-35b-a3b");
	const res = await fetch(`${baseURL}/chat/completions`, {
		method: "POST",
		headers: {
			"content-type": "application/json",
			authorization: `Bearer ${apiKey}`,
		},
		body: JSON.stringify({
			model: MODEL,
			temperature: 0,
			max_tokens: 4_000,
			response_format: { type: "json_object" },
			chat_template_kwargs: { enable_thinking: false },
			messages: [
				{ role: "system", content: FACTS_PROMPT },
				{ role: "user", content: text },
			],
		}),
		// Under the queue's 2 minutes, so no second server starts the same piece.
		signal: AbortSignal.timeout(90_000),
	});
	if (res.status === 429) return null;
	if (!res.ok) throw new Error(`facts model: ${res.status}`);
	const body = (await res.json()) as {
		choices?: { message?: { content?: string } }[];
	};
	return body.choices?.[0]?.message?.content ?? "";
}

type Thing = { name: string; kind: string };
const keyOf = (t: Thing) => `${normName(t.name)}|${t.kind}`;

// The dots' ids, made when new.
async function dots(userId: string, things: Thing[]) {
	const all = [...new Map(things.map((t) => [keyOf(t), t])).values()];
	await db
		.insert(libraryNode)
		.values(
			all.map((t) => ({
				...t,
				id: crypto.randomUUID(),
				userId,
				norm: normName(t.name),
			})),
		)
		.onConflictDoNothing();
	const rows = await db
		.select()
		.from(libraryNode)
		.where(
			and(
				eq(libraryNode.userId, userId),
				inArray(
					libraryNode.norm,
					all.map((t) => normName(t.name)),
				),
			),
		);
	return new Map(rows.map((r) => [`${r.norm}|${r.kind}`, r.id]));
}

export const facts: Step = async (job, file) => {
	const rows = await db
		.select({ n: libraryPassage.n, text: libraryPassage.text })
		.from(libraryPassage)
		.where(
			and(
				eq(libraryPassage.fileId, file.id),
				gte(libraryPassage.n, job.from),
				lt(libraryPassage.n, job.from + job.count),
			),
		)
		.orderBy(asc(libraryPassage.n));
	const reply = await ask(rows.map((r) => `[${r.n}]\n${r.text}`).join("\n\n"));
	if (reply === null) {
		if (Date.now() - file.createdAt.getTime() < BUSY_MS) return "busy";
		throw new Error("facts model: busy for too long");
	}
	const found = checkFacts(reply, new Map(rows.map((r) => [r.n, r.text])));
	if (!found) throw new Error("facts model: no JSON");
	const said = [
		...found.facts,
		...found.mentions.map((m) => ({
			n: m.n,
			from: null,
			label: "mentions",
			to: m.thing,
		})),
	];
	if (said.length) {
		const ids = await dots(
			file.userId,
			said.flatMap((s) => (s.from ? [s.from, s.to] : [s.to])),
		);
		const links = said.flatMap((s, i) => {
			const to = ids.get(keyOf(s.to));
			const from = s.from ? ids.get(keyOf(s.from)) : null;
			if (!to || from === undefined) return [];
			// The same piece run twice writes the same ids.
			return [
				{
					id: `${job.id}:${i}`,
					userId: file.userId,
					fileId: file.id,
					n: s.n,
					label: s.label,
					from,
					to,
				},
			];
		});
		if (links.length)
			await db.insert(libraryLink).values(links).onConflictDoNothing();
	}
	await markDone(job);
	await afterFacts(file.id);
	return "over";
};
