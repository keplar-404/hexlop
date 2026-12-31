// The ZIP of an Office file: its parts, and which part points to which.
import { posix } from "node:path";
import { unzipSync } from "fflate";
import { Refused } from "../made";
import { walk } from "../walk";

// Big enough for real files, small enough that a "ZIP bomb" is refused. A part that says a smaller size than
// it has is cut off there.
const MAX_PART = 512 * 1024 * 1024;

export function namesOf(zip: Uint8Array) {
	const names: string[] = [];
	unzipSync(zip, {
		filter: (f) => {
			names.push(f.name);
			return false;
		},
	});
	return names;
}

/** Empty when it isn't there. */
export function partOf(zip: Uint8Array, path: string): Uint8Array {
	const parts = unzipSync(zip, {
		filter: (f) => {
			if (f.name === path && f.originalSize > MAX_PART)
				throw new Refused("too-big");
			return f.name === path;
		},
	});
	return parts[path] ?? new Uint8Array();
}

export const xmlOf = (zip: Uint8Array, path: string) =>
	new TextDecoder().decode(partOf(zip, path));

/** What a part points to: its own id for it, and the path. */
export function links(zip: Uint8Array, part: string) {
	const out = new Map<string, string>();
	const folder = posix.dirname(part);
	const list = `${folder}/_rels/${posix.basename(part)}.rels`;
	walk(xmlOf(zip, list), {
		open(tag, a) {
			if (tag !== "Relationship" || a.TargetMode === "External") return;
			// "../media/a.png" next to "ppt/slides/slide1.xml" is "ppt/media/a.png".
			const path = posix.resolve("/", folder, a.Target ?? "");
			out.set(a.Id, path.slice(1));
		},
	});
	return out;
}
