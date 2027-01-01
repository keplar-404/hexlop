import { NO_TRAINING } from "./models";

// One call to OpenRouter on our key, for work that isn't a chat (the file library). Only for the server.
export async function openRouter<T>(
	path: "chat/completions" | "embeddings",
	body: { model: string } & Record<string, unknown>,
	timeoutMs: number,
) {
	const res = await fetch(`https://openrouter.ai/api/v1/${path}`, {
		method: "POST",
		headers: {
			"content-type": "application/json",
			authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
		},
		body: JSON.stringify({ ...body, provider: NO_TRAINING }),
		signal: AbortSignal.timeout(timeoutMs),
	});
	if (!res.ok) throw new OpenRouterError(body.model, res.status);
	return (await res.json()) as T;
}

export class OpenRouterError extends Error {
	constructor(
		model: string,
		readonly status: number,
	) {
		super(`OpenRouter ${model}: ${status}`);
	}
	/** Busy, down or our balance is empty: the same call can work later. */
	get passing() {
		return [402, 408, 429].includes(this.status) || this.status >= 500;
	}
}

// Asks a small model for JSON. `cut`: the answer broke off, so it is not whole.
export async function askJson(
	model: string,
	messages: { role: "system" | "user"; content: unknown }[],
	maxTokens: number,
	timeoutMs: number,
) {
	const body = await openRouter<{
		choices?: { message?: { content?: string }; finish_reason?: string }[];
	}>(
		"chat/completions",
		{
			model,
			messages,
			temperature: 0,
			max_tokens: maxTokens,
			reasoning: { enabled: false },
			response_format: { type: "json_object" },
		},
		timeoutMs,
	);
	const choice = body.choices?.[0];
	return {
		text: choice?.message?.content ?? "",
		cut: choice?.finish_reason !== "stop",
	};
}
