import { strToU8, zipSync } from "fflate";

// The sheet viewer refuses bigger tables; those are shown as text.
const MAX_CELLS = 200_000;

export function parseCsv(text: string) {
	const first = text.slice(0, text.search(/[\r\n]|$/));
	// Excel saves ";" where "," is the decimal sign.
	const by = [",", ";", "\t"].find((d) => first.includes(d)) ?? ",";
	const cell = new RegExp(
		`("[^"]*(?:""[^"]*)*"|[^${by}\\r\\n]*)(${by}|\\r?\\n|\\r|$)`,
		"g",
	);
	const rows: string[][] = [[]];
	for (const [, raw, end] of text.matchAll(cell)) {
		const quoted = raw.length > 1 && raw.startsWith('"') && raw.endsWith('"');
		rows[rows.length - 1].push(
			quoted ? raw.slice(1, -1).replaceAll('""', '"') : raw,
		);
		if (!end) break;
		if (end !== by) rows.push([]);
	}
	// The line end after the last row starts no new one.
	if (rows[rows.length - 1].join("") === "") rows.pop();
	return rows;
}

const xmlText = (s: string) =>
	s
		// biome-ignore lint/suspicious/noControlCharactersInRegex: XML forbids them
		.replace(/[\0-\x08\x0b\x0c\x0e-\x1f]/g, "")
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;");

const SHEET = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
const LINK =
	"http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const KIND = "application/vnd.openxmlformats-officedocument.spreadsheetml";

// A one-sheet workbook of the table. Every value stays the text it was: 007 keeps its zeros, and
// "=..." never becomes a formula. Null: too big for the sheet viewer.
export function csvToXlsx(text: string) {
	const rows = parseCsv(text);
	const widths: number[] = [];
	let cells = 0;
	for (const row of rows) {
		cells += row.length;
		row.forEach((v, i) => {
			widths[i] = Math.min(50, Math.max(widths[i] ?? 8, v.length + 2));
		});
	}
	if (!cells || cells > MAX_CELLS) return null;
	const cols = widths.map(
		(w, i) =>
			`<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`,
	);
	const data = rows.map(
		(row) =>
			`<row>${row.map((v) => `<c t="inlineStr"><is><t xml:space="preserve">${xmlText(v)}</t></is></c>`).join("")}</row>`,
	);
	const link = (type: string, target: string) =>
		`<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="r1" Type="${LINK}/${type}" Target="${target}"/></Relationships>`;
	const files = {
		"[Content_Types].xml": `<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="${KIND}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${KIND}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${KIND}.styles+xml"/></Types>`,
		"_rels/.rels": link("officeDocument", "xl/workbook.xml"),
		"xl/workbook.xml": `<workbook xmlns="${SHEET}" xmlns:r="${LINK}"><sheets><sheet name="Table" sheetId="1" r:id="r1"/></sheets></workbook>`,
		"xl/_rels/workbook.xml.rels": link("worksheet", "worksheets/sheet1.xml"),
		// The sheet viewer opens no workbook without it.
		"xl/styles.xml": `<styleSheet xmlns="${SHEET}"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellXfs></styleSheet>`,
		"xl/worksheets/sheet1.xml": `<worksheet xmlns="${SHEET}"><cols>${cols.join("")}</cols><sheetData>${data.join("")}</sheetData></worksheet>`,
	};
	return zipSync(
		Object.fromEntries(Object.entries(files).map(([p, x]) => [p, strToU8(x)])),
		{ level: 1 },
	);
}
