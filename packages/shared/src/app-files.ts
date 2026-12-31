import { nameOfKey, ownsKey } from "./files";
import type { ApprovalAction } from "./routines";
import { readStored, storedFile } from "./stored-file";

// Where a draft's arguments say `{ "hexlop_file": "<file id>" }`, the file itself goes in when it is approved:
// a copy made earlier could be gone by then, and the file shown is always the one sent.
const MARK = "hexlop_file";
// shortcut: Composio's client holds the whole file in memory; upload in parts if people need bigger ones.
const MAX_APP_FILE = 50 * 1024 * 1024;

type AppFile = { name: string; mimetype: string; s3key: string };
type Client = {
	files: {
		upload(o: {
			file: File;
			toolSlug: string;
			toolkitSlug: string;
		}): Promise<AppFile>;
	};
	tools: {
		getRawComposioToolBySlug(
			slug: string,
		): Promise<{ toolkit?: { slug: string } }>;
		execute(
			slug: string,
			o: {
				userId: string;
				arguments: Record<string, unknown>;
				dangerouslySkipVersionCheck: true;
			},
		): Promise<{ successful?: boolean; data?: unknown; error?: unknown }>;
	};
};

const markOf = (v: object) => {
	const key = (v as Record<string, unknown>)[MARK];
	return typeof key === "string" ? key : undefined;
};

const FILE_ID = /^u\/[^/\s]+\/c\/[^/\s]+\/\S+$/;

// Models often give the bare file id, alone or as Composio's own `s3key`: the same mark, so the draft shows the file.
export function markFiles(value: unknown): unknown {
	if (typeof value === "string")
		return FILE_ID.test(value) ? { [MARK]: value } : value;
	if (!value || typeof value !== "object" || markOf(value)) return value;
	if (Array.isArray(value)) return value.map(markFiles);
	const { s3key } = value as { s3key?: unknown };
	if (typeof s3key === "string" && FILE_ID.test(s3key)) return markFiles(s3key);
	return Object.fromEntries(
		Object.entries(value).map(([k, v]) => [k, markFiles(v)]),
	);
}

// The file ids in an action's arguments, each once.
export function filesIn(value: unknown): string[] {
	if (!value || typeof value !== "object") return [];
	const key = markOf(value);
	return key ? [key] : [...new Set(Object.values(value).flatMap(filesIn))];
}

export async function putFiles(
	value: unknown,
	put: (key: string) => Promise<unknown>,
): Promise<unknown> {
	if (!value || typeof value !== "object") return value;
	const key = markOf(value);
	if (key) return put(key);
	if (Array.isArray(value))
		return Promise.all(value.map((v) => putFiles(v, put)));
	return Object.fromEntries(
		await Promise.all(
			Object.entries(value).map(async ([k, v]) => [k, await putFiles(v, put)]),
		),
	);
}

// Why this file can't go to an app, or null.
export async function fileRefusal(userId: string, key: string) {
	if (!ownsKey(userId, key)) return "No such file.";
	const file = await storedFile(key);
	if ("error" in file) return file.error;
	return file.size > MAX_APP_FILE
		? "Files over 50 MB can't be sent to an app."
		: null;
}

// One of the user's own files, handed to Composio for one app action.
export async function fileToApp(
	client: Client,
	userId: string,
	key: string,
	tool: string,
) {
	const no = await fileRefusal(userId, key);
	if (no) throw new Error(no);
	const [{ bytes, type }, { toolkit }] = await Promise.all([
		readStored(key),
		client.tools.getRawComposioToolBySlug(tool),
	]);
	if (!toolkit) throw new Error(`No such action: ${tool}`);
	return client.files.upload({
		file: new File([bytes], nameOfKey(key), { type }),
		toolSlug: tool,
		toolkitSlug: toolkit.slug,
	});
}

// Runs an approved action, its files put in first.
export async function runAppAction(
	client: Client,
	userId: string,
	{ tool, arguments: args }: ApprovalAction,
) {
	return client.tools.execute(tool, {
		userId,
		arguments: (await putFiles(args, (key) =>
			fileToApp(client, userId, key, tool),
		)) as Record<string, unknown>,
		dangerouslySkipVersionCheck: true,
	});
}
