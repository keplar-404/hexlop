// Emails: who, when, about what, and the text. Attached files are named, not read.
import type { Block } from "@repo/shared/library-split";
import PostalMime, { type Address, type Email } from "postal-mime";
import { paged, plain } from "./text";
import { webPage } from "./web-page";

export type Heads = [name: string, value: string | undefined][];

const people = (all: Address[] = []): string =>
	all
		.map((a) =>
			a.group
				? `${a.name}: ${people(a.group)}`
				: a.name && a.name !== a.address
					? `${a.name} <${a.address}>`
					: (a.address ?? ""),
		)
		.join(", ");

const headsOf = (m: Email): Heads => [
	["Subject", m.subject],
	["From", people(m.from && [m.from])],
	["To", people(m.to)],
	["Cc", people(m.cc)],
	["Date", m.date],
];
/** The lines a mail travelled with, as Outlook keeps them. */
export const readHeads = async (lines: string) =>
	headsOf(await PostalMime.parse(`${lines.trim()}\r\n\r\n`));

export function letter(heads: Heads, text: Block[], attached: string[]) {
	const known = heads.filter(([, value]) => value?.trim());
	const subject = known.find(([name]) => name === "Subject")?.[1] ?? "Email";
	const names = attached.join(", ");
	return paged([
		{ page: 1, kind: "title", text: `# ${subject}` },
		{
			page: 1,
			kind: "text",
			text: known.map(([name, value]) => `${name}: ${value}`).join("\n"),
		},
		...text,
		...(names
			? [
					{
						page: 1,
						kind: "text" as const,
						text: `Attached files, not read (add them to the library themselves): ${names}`,
					},
				]
			: []),
	]);
}

export async function emailBlocks(data: Uint8Array) {
	const mail = await PostalMime.parse(data);
	const text = mail.text?.trim() ? plain(mail.text) : webPage(mail.html ?? "");
	return letter(
		headsOf(mail),
		text,
		// A picture inside the text itself is no attached file.
		mail.attachments
			.filter((a) => !a.related)
			.map((a) => a.filename ?? "unnamed"),
	);
}
