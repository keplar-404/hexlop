const MOST = 40;

// What the agent sees of a skill's files. A long list would fill its context: past MOST, only the folders.
export function fileList(paths: string[]) {
	if (paths.length <= MOST) return paths;
	const folders = new Map<string, number>();
	for (const path of paths) {
		const [top = "", ...rest] = path.split("/");
		const name = rest.length ? `${top}/` : top;
		folders.set(name, (folders.get(name) ?? 0) + 1);
	}
	return [...folders].map(([name, n]) =>
		name.endsWith("/") ? `${name} (${n} files)` : name,
	);
}
