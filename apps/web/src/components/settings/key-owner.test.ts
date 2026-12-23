import { expect, test } from "bun:test";
import { keyOwner } from "./key-owner";

test("a key is recognised by how it starts, and a plain one is nobody's", () => {
	expect(keyOwner(" sk-ant-api03-x")).toBe("anthropic");
	expect(keyOwner("sk-or-v1-x")).toBe("openrouter");
	expect(keyOwner("sk-proj-x")).toBe("openai");
	expect(keyOwner("sk-1234")).toBeUndefined();
});
