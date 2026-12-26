import { defineEval } from "eve/evals";
import { ask } from "./ask";

export default defineEval({
	description: "Small talk needs no tools.",
	async test(t) {
		await ask(t, "full", "Hi! How are you?");
		t.succeeded();
		t.usedNoTools();
	},
});
