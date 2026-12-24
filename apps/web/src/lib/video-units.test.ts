import { expect, test } from "bun:test";
import { videoUnits } from "./video-units";

const mark = [0, 0, 0, 1, 9, 0x10];
const key = [...mark, 0, 0, 0, 1, 0x67, 1, 2, 0, 0, 1, 0x65, 3];
const next = [...mark, 0, 0, 1, 0x41, 4, 5];

// The network cuts anywhere, also inside a mark: every size must give the same pictures.
test("pictures come out whole however the stream is cut", () => {
	const stream = new Uint8Array([...key, ...next, ...next, ...mark]);
	for (let size = 1; size <= stream.length; size++) {
		const got: [number[], boolean][] = [];
		const push = videoUnits((u, k) => got.push([[...u], k]));
		for (let i = 0; i < stream.length; i += size)
			push(stream.subarray(i, i + size));
		expect(got).toEqual([
			[key, true],
			[next, false],
			[next, false],
		]);
	}
});
