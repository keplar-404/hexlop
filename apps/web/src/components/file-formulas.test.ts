import { expect, test } from "bun:test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { fillFormulas } from "./file-formulas";

const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const REL =
	"http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG = "http://schemas.openxmlformats.org/package/2006";
const MAIN = "application/vnd.openxmlformats-officedocument.spreadsheetml";

// The parts openpyxl writes, with its absolute sheet path and empty <v />.
const book = (cells: string) =>
	zipSync({
		"[Content_Types].xml": strToU8(
			`<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${MAIN}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${MAIN}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${MAIN}.styles+xml"/></Types>`,
		),
		"_rels/.rels": strToU8(
			`<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
		),
		"xl/workbook.xml": strToU8(
			`<workbook ${NS} xmlns:r="${REL}"><sheets><sheet name="R&amp;D 'x'" sheetId="1" r:id="rId1"/></sheets></workbook>`,
		),
		"xl/_rels/workbook.xml.rels": strToU8(
			`<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="/xl/worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
		),
		"xl/styles.xml": strToU8(
			`<styleSheet ${NS}><numFmts count="0"/><fonts count="1"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
		),
		"xl/worksheets/sheet1.xml": strToU8(
			`<worksheet ${NS}><sheetData><row r="1">${cells}</row></sheetData></worksheet>`,
		),
	}) as Uint8Array<ArrayBuffer>;
const sheet = (b: Uint8Array) =>
	strFromU8(unzipSync(b)["xl/worksheets/sheet1.xml"]);

test("blank formula cells get their results; saved ones and styles stay", async () => {
	const out = sheet(
		await fillFormulas(
			book(
				'<c r="A1" t="n"><v>30</v></c><c r="B1" s="1"/><c r="C1" s="1"><f>A1/200</f><v /></c><c r="D1"><f>IF(A1&gt;20,"yes &amp; ok","no")</f><v></v></c><c r="E1"><f>1/0</f></c><c r="F1"><f>A1*2</f><v>999</v></c><c r="G1"><f>NOSUCHFN(A1)</f><v /></c>',
			),
		),
	);
	expect(out).toContain('<c r="B1" s="1"/>');
	expect(out).toContain('<c r="C1" s="1"><f>A1/200</f><v>0.15</v></c>');
	expect(out).toContain(
		' t="str"><f>IF(A1&gt;20,"yes &amp; ok","no")</f><v>yes &amp; ok</v>',
	);
	expect(out).toContain('<c r="E1" t="e"><f>1/0</f><v>#DIV/0!</v></c>');
	expect(out).toContain("<v>999</v>");
	expect(out).toContain('<c r="G1"><f>NOSUCHFN(A1)</f><v /></c>');
});

test("a workbook with every result saved comes back untouched", async () => {
	const b = book(
		'<c r="A1"><f>1+1</f><v>2</v></c><c r="B1" t="str"><f>""</f><v></v></c>',
	);
	expect(await fillFormulas(b)).toBe(b);
});
