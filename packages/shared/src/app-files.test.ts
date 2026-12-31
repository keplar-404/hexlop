import { expect, test } from "bun:test";
import {
	fileRefusal,
	filesIn,
	markFiles,
	putFiles,
	runAppAction,
} from "./app-files";
import { draftTexts, editDraft } from "./draft-text";

const mark = (key: string) => ({ hexlop_file: key });

test("files are found and put in wherever an action takes them", async () => {
	const args = {
		subject: "Invoice",
		attachment: mark("a"),
		images: [mark("b"), mark("a")],
	};
	expect(filesIn(args)).toEqual(["a", "b"]);
	expect(filesIn(null)).toEqual([]);
	expect(await putFiles(args, async (key) => `file ${key}`)).toEqual({
		subject: "Invoice",
		attachment: "file a",
		images: ["file b", "file a"],
	});
});

test("a bare file id is marked, other texts are not", () => {
	const key = "u/me/c/1/x/a.pdf";
	expect(
		markFiles({
			body: `See ${key}`,
			attachment: key,
			images: [{ name: "a", s3key: key }, mark(key)],
			to: "a@b.c",
			count: 2,
		}),
	).toEqual({
		body: `See ${key}`,
		attachment: mark(key),
		images: [mark(key), mark(key)],
		to: "a@b.c",
		count: 2,
	});
});

test("another user's file is refused, and nothing is sent", async () => {
	expect(await fileRefusal("me", "u/other/c/1/x/a.pdf")).toBe("No such file.");
	let ran = false;
	const client = {
		files: { upload: async () => ({ name: "", mimetype: "", s3key: "" }) },
		tools: {
			getRawComposioToolBySlug: async () => ({ toolkit: { slug: "gmail" } }),
			execute: async () => {
				ran = true;
				return {};
			},
		},
	};
	const action = {
		tool: "GMAIL_SEND_EMAIL",
		arguments: { attachment: mark("u/other/c/1/x/a.pdf") },
	};
	await expect(runAppAction(client, "me", action)).rejects.toThrow(
		"No such file.",
	);
	expect(ran).toBe(false);
});

test("only the texts shown can be edited", () => {
	const action = {
		tool: "GMAIL_SEND_EMAIL",
		arguments: {
			body: "Hi",
			user_id: "me",
			is_html: false,
			attachment: mark("a"),
		},
	};
	expect(draftTexts(action)).toEqual([{ name: "body", value: "Hi" }]);
	expect(
		editDraft(action, { body: "", user_id: "you", attachment: "x", bcc: "y" }),
	).toEqual({ ...action, arguments: { ...action.arguments, body: "" } });
});
