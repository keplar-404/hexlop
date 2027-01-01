// Office files before 2007, newer ones with a password, and Outlook's own: one kind of box with parts in it.
import MsgReader from "@kenjiuno/msgreader";
import WordExtractor from "word-extractor";
import { CFB } from "xlsx";
import { Refused } from "../made";
import { letter, readHeads } from "../mail";
import { toTable } from "../table";
import { decodeOld, plain } from "../text";
import { webPage } from "../web-page";
import { oldSlides } from "./old-slides";
import type { Paper } from "./paper";
import { workbook } from "./workbook";

export async function oldOffice(data: Uint8Array): Promise<Paper> {
	const box = CFB.read(data, { type: "array" });
	const part = (name: string) =>
		CFB.find(box, name)?.content as Uint8Array | undefined;
	const locked = new Refused("office-password");
	if (part("EncryptedPackage")) throw locked;
	const only = (blocks: Paper["blocks"]) => ({ blocks, pictures: [] });
	const doc = part("WordDocument");
	if (doc && doc[11] & 1) throw locked;
	if (doc) return only(await oldWord(data));
	if (part("Workbook") || part("Book"))
		try {
			return workbook(data);
		} catch (e) {
			if (/password|encrypt/i.test((e as Error).message)) throw locked;
			throw e;
		}
	const deck = part("PowerPoint Document");
	if (deck) return only(oldSlides(deck));
	return only(await outlook(data));
}

// ponytail: words deleted under "track changes" may still be there; docx leaves them out
async function oldWord(data: Uint8Array) {
	const doc = await new WordExtractor().extract(Buffer.from(data));
	const all = [
		doc.getBody(),
		doc.getTextboxes(),
		doc.getFootnotes(),
		doc.getEndnotes(),
		doc.getHeaders(),
	];
	// Each paragraph is one line there, and each row of a table one with a tab after each cell.
	const text = all
		.join("\n")
		.replace(/(^.*\t.*(\n|$)){2,}/gm, (rows) => {
			const cells = rows
				.trimEnd()
				.split("\n")
				.map((r) => r.replace(/\t$/, "").split("\t"));
			return `\n${toTable(cells).replaceAll("\n", "\r")}\n`;
		})
		.replace(/\n/g, "\n\n");
	return plain(text.replaceAll("\r", "\n"));
}

async function outlook(data: Uint8Array) {
	const { buffer, byteOffset, length } = data;
	const mail = new MsgReader(
		buffer.slice(byteOffset, byteOffset + length) as ArrayBuffer,
	).getFileData();
	if (mail.error) throw new Error("no mail");
	const names = (type: string) =>
		(mail.recipients ?? [])
			.filter((r) => r.recipType === type)
			.map((r) => r.name || r.smtpAddress || r.email)
			.join(", ");
	// Sent mail holds the lines it travelled with; a draft only has its own parts.
	const heads = mail.headers
		? await readHeads(mail.headers)
		: ([
				["Subject", mail.subject],
				["From", mail.senderName || mail.senderSmtpAddress],
				["To", names("to")],
				["Cc", names("cc")],
			] satisfies Parameters<typeof letter>[0]);
	const html = mail.html ? decodeOld(mail.html) : (mail.bodyHtml ?? "");
	const clean = (s = "") => s.replaceAll("\0", "");
	return letter(
		heads.map(([name, value]) => [name, clean(value)]),
		mail.body?.trim() ? plain(clean(mail.body)) : webPage(html),
		(mail.attachments ?? []).map(
			(a) => clean(a.fileName ?? a.name) || "unnamed",
		),
	);
}
