// Which Office file a ZIP is.
import { zipSync } from "fflate";
import { openDocument } from "./open-document";
import type { Paper } from "./paper";
import { namesOf, partOf, xmlOf } from "./parcel";
import { slides } from "./slides";
import { word } from "./word";
import { workbook } from "./workbook";

export function readOffice(zip: Uint8Array): Paper {
	const names = namesOf(zip);
	if (names.includes("word/document.xml")) return word(zip);
	if (names.includes("ppt/presentation.xml")) return slides(zip);
	if (xmlOf(zip, "mimetype").includes("opendocument"))
		return names.includes("content.xml") && !isSheet(zip)
			? openDocument(zip)
			: workbook(light(zip, names));
	if (names.some((n) => /^xl\/workbook\./.test(n)))
		return workbook(light(zip, names));
	throw new Error("no Office file");
}

const isSheet = (zip: Uint8Array) =>
	xmlOf(zip, "mimetype").includes("spreadsheet");

/** The same file without its pictures, and unpacked by us: the sheet reader has no limit for a "ZIP bomb". */
const light = (zip: Uint8Array, names: string[]) =>
	zipSync(
		Object.fromEntries(
			names
				.filter((n) => /(\.(xml|rels|bin)|mimetype)$/.test(n))
				.map((n) => [n, partOf(zip, n)]),
		),
		{ level: 0 },
	);
