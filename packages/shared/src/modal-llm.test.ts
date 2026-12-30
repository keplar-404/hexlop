import { expect, test } from "bun:test";
import { tokenCredits } from "./credit-prices";
import { modalLlm } from "./modal-llm";
import { findModel } from "./models";
import { modalModels } from "./models-modal";

test("each Modal model has its own address, and none without the settings", () => {
	Object.assign(process.env, {
		MODAL_LLM_URL: "https://w--ep-{name}-server.modal.direct",
		MODAL_KEY: "wk",
		MODAL_SECRET: "ws",
	});
	expect(modalLlm("qwen4-35b-a3b")).toEqual({
		baseURL: "https://w--ep-qwen4-35b-a3b-server.modal.direct/v1",
		apiKey: "wk.ws",
	});
	process.env.MODAL_LLM_URL = "";
	expect(() => modalLlm("x")).toThrow("not set up");
});

test("Modal reports no cost, so the price list charges it", () => {
	for (const m of modalModels) {
		expect(findModel(m.id)).toBe(m);
		expect(tokenCredits(m.id, { inputTokens: 1e6 })).toBeCloseTo(
			tokenCredits(m.id, { costUsd: m.price[0] }),
		);
	}
});
