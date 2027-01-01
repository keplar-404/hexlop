type Line = {
	start?: number | null;
	end?: number | null;
	text?: string | null;
};
export type Section = Line & {
	section_type?: string | null;
	lines?: Line[] | null;
};

const at = (v: number | null | undefined) => ((v ?? 0) / 1000).toFixed(1);

// Each line with its seconds: what `edit`, `extend` and `lyrics_video` need to point at a part.
export const timedLyrics = (sections: Section[]) =>
	sections
		.flatMap((s) => [
			...(s.section_type
				? [`[${s.section_type} ${at(s.start)}-${at(s.end)}]`]
				: []),
			...(s.lines ?? []).map(
				(l) => `${at(l.start)}-${at(l.end)} ${l.text ?? ""}`,
			),
		])
		.join("\n");
