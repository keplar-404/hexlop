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
        # Skills also run their scripts by name; the library is saved from Windows, without that permission.
        if base64.b64decode(data[:4]).startswith(b"#!"):
            os.fchmod(f.fileno(), 0o755)
# Skills that need a program (Node, Blender...) source this to install it once.
with open(os.path.expanduser("~/.skills/setup.sh"), "w") as f:
    f.write(skill["setup"])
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
		stdin: JSON.stringify({
			id: skill.id,
			files: Object.fromEntries(files),
			setup: await readFile(join(skill.folder, "../setup.sh"), "utf8"),
		}),
		signal: ctx.abortSignal,
	});
	return done.exitCode === 0
		? {
				folder: done.stdout.trim(),
				note: "Work and save in your home folder: this one is replaced at the next copy.",
			}
		: { error: `Could not copy the skill: ${done.stderr.slice(-500)}` };
}
