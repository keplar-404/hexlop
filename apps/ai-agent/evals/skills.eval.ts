import { defineEval } from "eve/evals";
import { ask } from "./ask";

export default [
	defineEval({
		description: "The agent finds and opens a deferred skill.",
		async test(t) {
			await ask(
				t,
				"full",
				"Don't touch the computer. Look in your skills for the detailed guide to the CUA computer harness workflow, and tell me how many steps one run_steps call may have.",
			);
			t.succeeded();
			t.calledSkill("cua-computer-workflow");
			t.messageIncludes("64");
		},
	}),
	defineEval({
		description: "A helper has the same skills.",
		async test(t) {
			await ask(
				t,
				"full",
				"Use one helper for this, don't answer yourself: it must not touch the computer, must load the skill `cua-computer-workflow` with eve__skill, and report how many steps one run_steps call may have. Then tell me the number.",
			);
			t.succeeded();
			t.calledAgent("agent", { output: /64/ });
		},
	}),
];
