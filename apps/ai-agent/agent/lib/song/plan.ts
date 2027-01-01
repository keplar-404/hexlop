import { falModel, falModels } from "@repo/shared/fal-models";
import * as change from "./change";
import type { SongAction, SongInput } from "./input";
import * as fresh from "./new";
import * as read from "./read";
import type { Ask, Rule } from "./rule";

const RULES: Record<SongAction, (ask: Ask) => Rule> = {
	...fresh,
	...change,
	...read,
};
// Handing Mureka a file costs extra.
const UPLOAD_USD = 0.01;

// One request as the fal.ai call that does it, with its full price. What is missing is said here, before
// anything is reserved or paid. `picked`: the music model in the prompt bar; not a Mureka one: the cheaper.
export function songPlan(
	input: SongInput,
	picked: unknown,
	type = "",
): Rule | { error: string } {
	const rule = RULES[input.action]({
		input,
		mureka: falModel("music", picked) ?? falModels.music[0],
		type,
	});
	const gone = rule.needs.filter(
		(n) => input[n] === undefined || input[n] === "",
	);
	if (gone.length) return { error: `${input.action} needs ${gone.join(", ")}` };
	const max = rule.maxLyrics;
	if (max && (input.lyrics?.length ?? 0) > max)
		return { error: `${input.action} takes up to ${max} letters of lyrics` };
	if (input.end !== undefined && input.end - (input.start ?? 0) < 3)
		return { error: "`end` must be 3 seconds or more after `start`" };
	return {
		...rule,
		usd: rule.usd + (rule.file?.purpose ? UPLOAD_USD : 0),
	};
}
