import { defineEval } from "eve/evals";
import { ask } from "./ask";

export default defineEval({
	description: "Apps open through the app tool, never a shell command.",
	async test(t) {
		await ask(t, "full", "Open the calculator on your computer.", {
			power_on_computer: { response: { ok: true } },
			app: { response: "[1] window: Calculator" },
			computer_shell: { response: { error: "Use the app tool." } },
		});
		t.succeeded();
		t.calledTool("app", { input: { action: "open" } });
		t.notCalledTool("computer_shell");
	},
});
