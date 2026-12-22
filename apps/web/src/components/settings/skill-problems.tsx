export type Problem = { file: string; issue: string };

// Why an upload was refused, file by file.
export function SkillProblems({ problems }: { problems: Problem[] }) {
	if (!problems.length) return null;
	return (
		<div
			role="alert"
			className="mb-4 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm"
		>
			<p className="mb-2 font-medium text-destructive">
				Nothing was uploaded. Fix these and try again:
			</p>
			<ul className="flex flex-col gap-1">
				{problems.map((p, i) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
					<li key={i}>
						{p.file && (
							<code className="mr-1.5 font-mono text-xs">{p.file}</code>
						)}
						{p.issue}
					</li>
				))}
			</ul>
		</div>
	);
}
