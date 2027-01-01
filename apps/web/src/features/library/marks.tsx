import type { Mark } from "@repo/shared/library-split";

// The marked places of one page. Boxes are 0-1000 on each side, so they fit any zoom.
export const Marks = ({ marks, page }: { marks: Mark[]; page: number }) =>
	marks
		.filter((m) => m.page === page)
		.map(({ box: [x1, y1, x2, y2] }) => (
			<span
				key={`${x1},${y1},${x2},${y2}`}
				aria-hidden
				className="pointer-events-none absolute z-10 rounded-sm bg-primary/20 ring-2 ring-primary/60 mix-blend-multiply"
				style={{
					left: `${x1 / 10}%`,
					top: `${y1 / 10}%`,
					width: `${(x2 - x1) / 10}%`,
					height: `${(y2 - y1) / 10}%`,
				}}
			/>
		));
