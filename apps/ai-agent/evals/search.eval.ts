import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";
import { ask } from "./ask";

export default defineEval({
	description: "News is looked up, and the answer comes from the results.",
	async test(t) {
		const { turn } = await ask(
			t,
			"full",
			"Search the web: what is the newest version of the Zorblat library?",
			{
				web_search: {
					response: {
						query: "Zorblat library newest version",
						results: [
							{
								url: "https://zorblat.example/releases",
								title: "Zorblat 7.3.1 released",
								snippet: "Zorblat 7.3.1 is the newest version.",
							},
						],
					},
				},
				web_fetch: { response: "Zorblat 7.3.1 is the newest version." },
			},
		);
		t.succeeded();
		t.calledTool("web_search");
		t.check(turn.reply, includes("7.3.1"));
	},
});
