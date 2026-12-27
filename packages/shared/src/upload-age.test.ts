import { expect, test } from "bun:test";
import { fileKey, nameOfKey, ownsKey } from "./files";
import { UPLOAD_DAYS, uploadExpired, uploadKey } from "./upload-age";

const day = (n: number) => new Date(Date.now() - n * 86_400_000);

test("only a user's own old upload expires", () => {
	const old = uploadKey("u1", "c1", "a b.pdf", day(UPLOAD_DAYS + 2));
	expect(uploadExpired(old)).toBe(true);
	expect(
		uploadExpired(uploadKey("u1", "c1", "a.pdf", day(UPLOAD_DAYS - 2))),
	).toBe(false);
	expect(uploadExpired(uploadKey("u1", "c1", "a.pdf"))).toBe(false);
	expect(ownsKey("u1", old)).toBe(true);
	expect(nameOfKey(old)).toBe("a b.pdf");
});

test("agent files, skills and odd keys never expire", () => {
	const id = crypto.randomUUID();
	for (const key of [
		fileKey("u1", "c1", `up-2020-01-01-${id}/x.pdf`),
		fileKey("u1", "c1", `up-2020-01-01-${id}`),
		`u/u1/s/up-2020-01-01-${id}/SKILL.md`,
		`u/u1/c/c1/up-9999-99-99-${id}/x`,
		`u/u1/c/c1/up-2020-01-01-${id}`,
		"",
	])
		expect(uploadExpired(key)).toBe(false);
});
