// Fails when a source file is over MAX lines. Rule: AGENTS.md "File size".
import { Glob } from "bun";

const MAX = 150;
// Generated code, vendored shadcn components, shadcn's theme file, pure data tables.
const EXEMPT = [
	/\/drizzle\//,
	/\/components\/ui\//,
	/\/app\/globals\.css$/,
	/\/demo\/data\.ts$/,
];

const over: string[] = [];
for (const dir of ["apps", "packages"])
	for await (const f of new Glob(`${dir}/**/*.{ts,tsx,css}`).scan({
		dot: false,
	}))
		if (
			!/node_modules|\.next|\.eve|\.d\.ts$/.test(f) &&
			!EXEMPT.some((r) => r.test(f.replaceAll("\\", "/")))
		) {
			const lines = (await Bun.file(f).text()).trimEnd().split("\n").length;
			if (lines > MAX) over.push(`${lines}\t${f}`);
		}
if (over.length) {
	console.error(`Over ${MAX} lines:\n${over.sort().join("\n")}`);
	process.exit(1);
}
