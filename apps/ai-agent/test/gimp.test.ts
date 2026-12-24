import { expect, test } from "bun:test";
import { GIMP } from "../agent/lib/gimp-helper";

test("the drawing words are whole: one open bracket would break every drawing", () => {
	const words = JSON.parse(GIMP.match(/write\(("(?:[^"\\]|\\.)*")/)?.[1] ?? "");
	const code = words.replace(/"[^"]*"/g, "");
	expect(code.split("(").length).toBe(code.split(")").length);
	expect(code).toContain("(define (canvas w h)");
});
