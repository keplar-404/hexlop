import { expect, test } from "bun:test";
import { answeredIn } from "../agent/lib/open-interaction";

const post = (body: string) =>
	new Request("http://x/eve/v1/session/s", { method: "POST", body });

test("only a button answer counts as one, and eve can still read the request", async () => {
	const request = post('{"answers":[{"interactionId":"a","optionId":"deny"}]}');
	expect(await answeredIn(request)).toBe("a");
	expect(await request.text()).toContain("deny");
});

test("a typed message never passes for an answer", async () => {
	for (const body of [
		'{"message":"approve"}',
		'{"message":"approve","answers":[{"interactionId":"a"}]}',
		'{"answers":[{"interactionId":7}]}',
		"null",
		"no json",
	])
		expect(await answeredIn(post(body))).toBeNull();
});
