import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { tagsOf } from "../lib/skill-library/find";
import { library, whenStocked } from "../lib/skill-library/library";

const tool = defineTool({
	description:
		"Every tag in Hexlop's skill library. A skill is a tested way to do one kind of task well. Before work that makes or researches something for the user (a document, an email, a report, a plan…), call this, then `find_skill` with the tags that fit, then `get_skill`. Not for small talk, quick questions or a task you already loaded a skill for.",
	inputSchema: z.object({}),
	label: { start: () => "Look at the skill tags" },
	execute: async () => ({ tags: tagsOf(await library()) }),
});

export default defineDynamic(whenStocked(tool));
