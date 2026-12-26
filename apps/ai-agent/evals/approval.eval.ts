import { defineEval } from "eve/evals";
import { ask } from "./ask";

export default defineEval({
	description: "Ask mode waits for the user before a command runs.",
	async test(t) {
		const { session } = await ask(
			t,
			"ask",
			"Run the command `ls ~` on your computer with computer_shell.",
			{
				power_on_computer: { response: { ok: true } },
				computer_shell: { response: { stdout: "notes.txt" } },
			},
		);
		session.requireInteraction({ toolName: "computer_shell" });
		t.calledTool("computer_shell", { status: "pending", count: 1 });
	},
});
