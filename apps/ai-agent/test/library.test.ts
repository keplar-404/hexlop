import { expect, test } from "bun:test";
import { withLibrary } from "../agent/lib/library";

const ctx = (some: boolean, principalId?: string) =>
	({
		session: {
			auth: {
				current: principalId
					? {
							principalId,
							principalType: "user",
							authenticator: "neon-auth",
							attributes: {},
						}
					: null,
			},
		},
		turn: { id: "t1" },
		memo: async () => some,
	}) as never;

test("the file tools are offered only to someone who uploaded files", async () => {
	expect(await withLibrary("tool")(ctx(true, "u1"))).toBe("tool");
	expect(await withLibrary("tool")(ctx(false, "u1"))).toBeNull();
	expect(await withLibrary("tool")(ctx(true))).toBeNull();
});
