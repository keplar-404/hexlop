import type { ApprovalAction } from "./routines";

// The texts of an app action the user may change before approving: the real ones that are sent, not the preview.
// shortcut: only texts at the top level; nested ones (a list of posts) can't be edited yet.
export const draftTexts = (action: ApprovalAction | null) =>
	Object.entries(action?.arguments ?? {}).flatMap(([name, value]) =>
		typeof value === "string" && !/(^|_)(id|urn)$/i.test(name)
			? [{ name, value }]
			: [],
	);

// Only texts the user was shown can change: never the action itself, an id or a file.
export function editDraft(
	action: ApprovalAction,
	edits: Record<string, string>,
): ApprovalAction {
	const changed = draftTexts(action).flatMap(({ name }) =>
		Object.hasOwn(edits, name) ? [[name, edits[name]]] : [],
	);
	return {
		...action,
		arguments: { ...action.arguments, ...Object.fromEntries(changed) },
	};
}
