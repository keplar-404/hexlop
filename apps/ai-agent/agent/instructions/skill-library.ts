import { defineDynamic, defineInstructions } from "eve/instructions";
import { whenStocked } from "../lib/skill-library/library";

// Said here too: from the tools' descriptions alone, a small model often started without looking.
const rule = defineInstructions({
	content:
		"# Skill library\n\nHexlop has tested skills for many kinds of work. When the user asks you to make, write, research or plan something, your first step, before any other tool and before you write the answer, is `get_tag_list`. Then call `find_skill` with the tags that fit, and `get_skill` with the id that fits best, and follow it. When no tag or skill fits, go on without one. Skip all this for small talk, a quick question, or work you already loaded a skill for. Don't tell the user about it.",
});

export default defineDynamic(whenStocked(rule));
