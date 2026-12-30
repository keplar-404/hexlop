// Where one of our models on Modal answers. MODAL_LLM_URL has {name} in the place of the endpoint's name.
export function modalLlm(name: string) {
	const { MODAL_LLM_URL: url, MODAL_KEY, MODAL_SECRET } = process.env;
	if (!url?.includes("{name}") || !MODAL_KEY || !MODAL_SECRET)
		throw new Error("The Modal models are not set up.");
	return {
		baseURL: `${url.replace("{name}", name).replace(/\/$/, "")}/v1`,
		apiKey: `${MODAL_KEY}.${MODAL_SECRET}`,
	};
}
