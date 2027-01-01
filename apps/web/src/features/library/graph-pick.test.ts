import { expect, test } from "bun:test";
import { dotAt } from "./graph-pick";

test("the closest dot under the mouse, none on empty ground", () => {
	const dots = [
		{ id: "big", x: 0, y: 0, r: 20 },
		{ id: "small", x: 30, y: 0, r: 5 },
	];
	const at = (x: number, y = 0) => dotAt(dots, { x, y }, (d) => d.r, 4)?.id;
	expect([at(0), at(29), at(22), at(0, 25)]).toEqual([
		"big",
		"small",
		"big",
		undefined,
	]);
});
