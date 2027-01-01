// Text into numbers that hold its meaning: near in meaning is near in numbers.
import { openRouter } from "./openrouter";

const MODEL = "perplexity/pplx-embed-v2-context-0.6b";
type Reply = { data: { embedding: number[] }[] };

// Passages that follow each other in one file, so each vector also knows its neighbours.
export const embedPassages = async (passages: string[]) =>
	(
		await openRouter<Reply>(
			"embeddings",
			{
				model: MODEL,
				input: [passages],
				input_type: "document",
				encoding_format: "float",
			},
			60_000,
		)
	).data.map((d) => d.embedding);

export const embedQuery = async (query: string) =>
	(
		await openRouter<Reply>(
			"embeddings",
			{
				model: MODEL,
				input: query,
				input_type: "query",
				encoding_format: "float",
			},
			10_000,
		)
	).data[0].embedding;
