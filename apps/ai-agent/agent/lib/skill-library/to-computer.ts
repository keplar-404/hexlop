import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { onComputer } from "../computer";
import type { LibrarySkill } from "./library";

// A fresh copy each time: a file an earlier version had must not stay.
const UNPACK = `import base64, json, os, shutil, sys
skill = json.load(sys.stdin)
home = os.path.expanduser("~/.skills/" + skill["id"])
shutil.rmtree(home, ignore_errors=True)
for path, data in skill["files"].items():
    to = os.path.join(home, path)
    os.makedirs(os.path.dirname(to), exist_ok=True)
    with open(to, "wb") as f:
        f.write(base64.b64decode(data))
print(home)`;

// The whole folder as it is, so paths written in the skill work there. Returns where it is.
export async function toComputer(
	ctx: Parameters<typeof onComputer>[0] & { abortSignal?: AbortSignal },
	skill: LibrarySkill,
) {
	const files = await Promise.all(
		skill.files.map(async ({ path }) => [
			path,
			await readFile(join(skill.folder, path), "base64"),
		]),
	);
	const done = await onComputer(ctx, `python3 -c '${UNPACK}'`, {
		stdin: JSON.stringify({ id: skill.id, files: Object.fromEntries(files) }),
		signal: ctx.abortSignal,
	});
	return done.exitCode === 0
		? { folder: done.stdout.trim() }
		: { error: `Could not copy the skill: ${done.stderr.slice(-500)}` };
}
