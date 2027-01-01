// What opening a file gives, or why it can't be read.
import type { Opened } from "@repo/shared/file-opener";

/** `view`: the PDF to show in place of a file browsers can't show. */
export type Made = Opened & { view?: Uint8Array };

export type Why = Extract<Opened, { error: string }>["error"];
export class Refused extends Error {
	constructor(readonly why: Why) {
		super(why);
	}
}
