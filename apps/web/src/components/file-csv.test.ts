import { expect, test } from "bun:test";
import { strFromU8, unzipSync } from "fflate";
import { csvToXlsx, parseCsv } from "./file-csv";

test("quotes, commas and line breaks inside a cell, empty cells, CRLF", () => {
	expect(parseCsv('a,"b, ""c""\nd",\r\n1,,3\r\n')).toEqual([
		["a", 'b, "c"\nd', ""],
		["1", "", "3"],
	]);
});

test("semicolon and tab files, and a broken quote loses nothing", () => {
	expect(parseCsv("a;b\n1,5;2")).toEqual([
		["a", "b"],
		["1,5", "2"],
	]);
	expect(parseCsv("a\tb")).toEqual([["a", "b"]]);
	expect(parseCsv('a,"broken\nb,c')).toEqual([
		["a", '"broken'],
		["b", "c"],
	]);
	expect(parseCsv("")).toEqual([]);
});

test("the sheet keeps values as text and escapes them; a huge table is refused", () => {
	const out = csvToXlsx("id,f\n007,=1+1<&");
	const xml = strFromU8(
		unzipSync(out as Uint8Array)["xl/worksheets/sheet1.xml"],
	);
	expect(xml).toContain('preserve">007</t>');
	expect(xml).toContain('preserve">=1+1&lt;&amp;</t>');
	expect(xml).not.toContain("<f>");
	expect(csvToXlsx("a,b\n".repeat(100_001))).toBeNull();
});
