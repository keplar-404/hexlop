import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { findByTags, tagsOf } from "../lib/skill-library/find";
import { library, whenStocked } from "../lib/skill-library/library";

const tool = defineTool({
	description:
		"Find skills in Hexlop's skill library by tags from `get_tag_list`. Returns the id and when to use each skill that has any of the tags, best match first; `task` puts the ones about the same thing on top. Choose the one whose when_to_use fits the task and load it with `get_skill`; when none fits, work without a skill.",
	inputSchema: z.object({
		tags: z.array(z.string().min(1).max(64)).min(1).max(10),
		task: z
			.string()
			.max(300)
			.optional()
			.describe("The task in a few English words, e.g. product launch teaser"),
	}),
	label: { start: ({ tags }) => `Find a skill: ${tags.join(", ")}` },
	async execute({ tags, task }) {
		const skills = await library();
		const found = findByTags(skills, tags, task);
		return found.skills.length
			? found
			: { ...found, note: "No skill has these tags.", tags: tagsOf(skills) };
	},
});

export default defineDynamic(whenStocked(tool));
