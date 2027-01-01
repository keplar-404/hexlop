// Gets a file ready to read: counts its pages, or takes its text out at once.
import { kindOf } from "./kind";
import { type Made, Refused } from "./made";
import { emailBlocks } from "./mail";
import { readOffice } from "./office";
import { oldOffice } from "./office/old";
import type { Paper } from "./office/paper";
import { richText } from "./office/rich-text";
import { openPdf } from "./pdf";
import { openScan } from "./scan";
import { csvBlocks } from "./table";
import { decode, plain } from "./text";
import { webPage } from "./web-page";

async function written(data: Uint8Array, name: string) {
	const text = decode(data);
	if (text === null) return [];
	const start = text.slice(0, 200).trimStart();
	if (/\.[ct]sv$/i.test(name)) return csvBlocks(text);
	if (/\.eml$/i.test(name)) return emailBlocks(data);
	if (/\.html?$/i.test(name) || /^<(!doctype html|html)/i.test(start))
		return webPage(text);
	return plain(text);
}

async function read(data: Uint8Array, name: string): Promise<Paper> {
	const kind = kindOf(data);
	if (kind === "zip") return readOffice(data);
	if (kind === "ole") return oldOffice(data);
	const blocks = kind === "rtf" ? richText(data) : await written(data, name);
	return { blocks, pictures: [] };
}

export async function open(
	data: Uint8Array,
	name: string,
	password: string,
): Promise<Made> {
	try {
		const kind = kindOf(data);
		if (kind === "pdf") return await openPdf(data, password);
		if (kind === "photo") return { pages: 1, converted: false };
		if (kind === "scan") return await openScan(data);
		const { blocks, pictures } = await read(data, name);
		if (!blocks.length && !pictures.length) throw new Refused("unreadable");
		return { blocks, pictures: pictures.map((p) => p.page) };
	} catch (e) {
		// Never what else went wrong: it could quote the file.
		return { error: e instanceof Refused ? e.why : "unreadable" };
	}
}
