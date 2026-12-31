// Our file-opener server (apps/file-opener): opens files and draws their pages, locked away from everything else.
import type { Block } from "./library-split";

export const openerReady = () =>
	!!process.env.OPENER_URL && !!process.env.OPENER_TOKEN;

/** It handles as many files as it can right now: ask again in a moment. */
export class OpenerFull extends Error {}

// Over its own limit of 4 minutes a file, so it is the one that says "too slow".
const TIMEOUT = 6 * 60_000;

async function call<T>(path: string, body: unknown) {
	if (!openerReady()) throw new Error("Reading files is not set up.");
	const res = await fetch(`${process.env.OPENER_URL}${path}`, {
		method: "POST",
		headers: {
			authorization: `Bearer ${process.env.OPENER_TOKEN}`,
			"content-type": "application/json",
		},
		body: JSON.stringify(body),
		signal: AbortSignal.timeout(TIMEOUT),
	});
	if (res.status === 503) throw new OpenerFull();
	if (!res.ok) throw new Error(`file-opener ${path}: ${res.status}`);
	return (await res.json()) as T;
}

/** `converted`: it stored a PDF to show and draw in place of the file. `pictures`: the page of each one inside
 * an Office file whose text is all in `blocks`; they are drawn like pages, the first one is 1. */
export type Opened =
	| { pages: number; converted: boolean }
	| { blocks: Block[]; pictures: number[] }
	| { error: "password" | "office-password" | "unreadable" | "too-big" };

/** `put`: where it stores the PDF. */
export const openFile = (file: {
	url: string;
	name: string;
	put: string;
	password?: string;
}) => call<Opened>("/open", file);

/** `image`: a JPEG as base64, empty when the page can't be drawn. `text`: what the file itself holds.
 * `page`: where in the file it is; a picture inside an Office file stands on some page. */
export type Page = {
	image: string;
	text: string;
	blank: boolean;
	page: number;
};
export const drawPages = async (part: {
	url: string;
	start: number;
	count: number;
}) => (await call<{ pages: Page[] }>("/draw", part)).pages;
