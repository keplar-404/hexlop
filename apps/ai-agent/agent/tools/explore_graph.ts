import { findDots, linksOf, pathBetween } from "@repo/shared/library-graph";
import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { appUserId, db } from "../lib/db";
import { NO_USER, say, withLibrary } from "../lib/library";

const tool = defineTool({
	description:
		"Look up a person, company, place, product, topic or event in the graph made from the files the user uploaded in Settings: what links to it, and in which file. With `to`, how two things are connected. Good for 'who works with X', 'what do we have about X', 'how are X and Y related'; for what a file says in detail, use search_files. Each fact has the url of the passage that says it. The graph was made by a model: check an important fact with search_files or read_document.",
	inputSchema: z.object({
		name: z.string().trim().min(1).max(200),
		to: z
			.string()
			.trim()
			.min(1)
			.max(200)
			.optional()
			.describe("A second name: find how the two connect"),
	}),
	label: {
		start: ({ name, to }) =>
			to
				? `See how “${name}” and “${to}” connect`
				: `Look up “${name}” in your graph`,
	},
	async execute({ name, to }, ctx) {
		const userId = appUserId(ctx.session.auth.current);
		if (!userId) return { error: NO_USER };
		const [found, goals] = await Promise.all([
			findDots(db(), userId, name),
			to ? findDots(db(), userId, to) : [],
		]);
		if (!found.length)
			return { error: `"${name}" isn't in the graph. Try search_files.` };
		const others = found.slice(1).map((d) => `${d.name} (${d.kind})`);
		if (to) {
			if (!goals.length)
				return { error: `"${to}" isn't in the graph. Try search_files.` };
			const path = await pathBetween(db(), userId, found[0].id, goals[0].id);
			return {
				from: found[0].name,
				to: goals[0].name,
				...(path
					? { path: path.map(say) }
					: { note: "No link between them within 4 steps." }),
			};
		}
		return {
			name: found[0].name,
			kind: found[0].kind,
			links: found[0].links,
			facts: (await linksOf(db(), userId, [found[0].id])).map(say),
			...(others.length ? { alsoNamed: others } : {}),
		};
	},
});

export default defineDynamic(withLibrary(tool));
