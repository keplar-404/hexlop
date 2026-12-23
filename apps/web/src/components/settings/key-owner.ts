// Whose key this is, by how it starts (ids as in the provider list). Longest first:
// "sk-ant-" and "sk-or-" also start with "sk-".
const STARTS: [start: string, provider: string][] = [
	["sk-ant-", "anthropic"],
	["sk-or-", "openrouter"],
	["sk-proj-", "openai"],
	["AIza", "google"],
	["gsk_", "groq"],
	["xai-", "xai"],
	["pplx-", "perplexity"],
	["nvapi-", "nvidia"],
	["hf_", "huggingface"],
];

export const keyOwner = (key: string) =>
	STARTS.find(([start]) => key.trim().startsWith(start))?.[1];
