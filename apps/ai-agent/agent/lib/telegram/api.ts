import { chunks } from "../messenger/chunks";
import type { Button } from "../messenger/outlet";
import { toHtml } from "./format";

// Telegram's limit is 4096 characters after formatting; tags and escapes need the room.
const MAX = 3500;

// Another address only for tests or a self-hosted Bot API server.
const base = () => process.env.TELEGRAM_API_URL ?? "https://api.telegram.org";
const token = () => {
	const t = process.env.TELEGRAM_BOT_TOKEN;
	if (!t) throw new Error("TELEGRAM_BOT_TOKEN is not set");
	return t;
};

export class TelegramError extends Error {
	constructor(
		method: string,
		readonly status: number,
		description: string,
	) {
		super(`Telegram ${method} failed (${status}): ${description}`);
	}
}

export async function telegram<T = unknown>(
	method: string,
	body: Record<string, unknown> | FormData,
	retry = true,
): Promise<T> {
	const form = body instanceof FormData;
	const res = await fetch(`${base()}/bot${token()}/${method}`, {
		method: "POST",
		...(form ? {} : { headers: { "content-type": "application/json" } }),
		body: form ? body : JSON.stringify(body),
		signal: AbortSignal.timeout(form ? 120_000 : 20_000),
	});
	const answer = (await res.json().catch(() => ({}))) as {
		ok?: boolean;
		result?: T;
		description?: string;
		parameters?: { retry_after?: number };
	};
	if (answer.ok) return answer.result as T;
	const wait = answer.parameters?.retry_after;
	if (retry && wait && wait <= 30) {
		await new Promise((r) => setTimeout(r, wait * 1000));
		return telegram(method, body, false);
	}
	throw new TelegramError(method, res.status, answer.description ?? "");
}

// Markdown from a model, in as many messages as it needs; the buttons go under the last one.
export async function sendText(
	chatId: string,
	markdown: string,
	buttons?: Button[][],
) {
	const parts = chunks(markdown, MAX);
	for (const [i, part] of parts.entries()) {
		const more = {
			chat_id: chatId,
			link_preview_options: { is_disabled: true },
			...(buttons && i === parts.length - 1
				? { reply_markup: { inline_keyboard: buttons } }
				: {}),
		};
		await telegram("sendMessage", {
			...more,
			text: toHtml(part),
			parse_mode: "HTML",
		}).catch((e) => {
			// Formatting Telegram can't read must not lose the reply.
			if (!(e instanceof TelegramError) || e.status !== 400) throw e;
			return telegram("sendMessage", { ...more, text: part });
		});
	}
}

export async function download(fileId: string, max: number) {
	const { file_path, file_size = 0 } = await telegram<{
		file_path?: string;
		file_size?: number;
	}>("getFile", { file_id: fileId });
	if (file_size > max) return null;
	const res = await fetch(`${base()}/file/bot${token()}/${file_path}`, {
		signal: AbortSignal.timeout(60_000),
	});
	if (!res.ok) throw new Error(`Telegram file not read (${res.status})`);
	const bytes = new Uint8Array(await res.arrayBuffer());
	return bytes.byteLength > max ? null : bytes;
}
