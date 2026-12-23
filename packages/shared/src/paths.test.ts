import { expect, test } from "bun:test";
import {
	chatIdOf,
	chatPath,
	HOME,
	RETURN_TO,
	runPath,
	settingsPath,
} from "./paths";

test("a sign-in only returns to a page of the app", () => {
	for (const p of [
		HOME,
		chatPath("a-1"),
		runPath("r", "c"),
		settingsPath("mcp"),
	])
		expect(RETURN_TO.test(p)).toBe(true);
	for (const p of [
		"/",
		"//evil.com",
		"/dhx",
		"/dh/../login",
		"/dh/c/a?x=//evil.com",
		"/dh@evil.com",
		"https://evil.com/dh",
	])
		expect(RETURN_TO.test(p)).toBe(false);
});

test("a chat's address gives its id back", () => {
	expect(chatIdOf(chatPath("a-1"))).toBe("a-1");
	expect(chatIdOf(settingsPath("account"))).toBeUndefined();
});
