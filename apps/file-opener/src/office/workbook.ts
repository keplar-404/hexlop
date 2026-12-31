// Excel, old and new, and the sheets of LibreOffice: values as they are, dates written so nobody can misread them.
import * as XLSX from "xlsx";
import { exact, tables } from "../table";
import type { Paper } from "./paper";

const two = (n: number) => String(n).padStart(2, "0");

/** 2024-03-05 for a date: nobody can take the month for the day. Only a cell's format tells a date from a number. */
export function shown(value: number, format: string, date1904 = false) {
	// Only the first part (the others are for negative numbers and text), without its fixed words and colors.
	const code = format
		.toLowerCase()
		.replace(/"[^"]*"|[\\_*].|\[(?![hms]+\]).*?\]/g, "")
		.split(";")[0];
	if (code.startsWith("general")) return exact(value);
	const day = /[yd]/.test(code);
	const hour = /[hs]/.test(code);
	if (!day && !hour)
		return code.includes("%") ? `${exact(value * 100)}%` : exact(value);
	const seconds = Math.round(value * 86_400);
	const time = [seconds / 3600, (seconds / 60) % 60, seconds % 60]
		.map((n) => two(Math.floor(n)))
		.join(":");
	if (!day) return value < 0 ? exact(value) : time;
	const d = XLSX.SSF.parse_date_code((seconds + 0.1) / 86_400, { date1904 });
	if (!d) return exact(value);
	const date = `${d.y}-${two(d.m)}-${two(d.d)}`;
	const clock = [d.H, d.M, Math.floor(d.S)].map(two).join(":");
	return hour ? `${date} ${clock}` : date;
}

function textOf(cell: XLSX.CellObject | undefined, date1904: boolean) {
	if (!cell || cell.t === "z") return "";
	if (cell.t === "n")
		return shown(cell.v as number, String(cell.z ?? "General"), date1904);
	if (cell.t === "b") return cell.v ? "TRUE" : "FALSE";
	return String((cell.t === "e" && cell.w) || (cell.v ?? "")).trim();
}

export function workbook(data: Uint8Array): Paper {
	const book = XLSX.read(data, { dense: true, cellNF: true, cellHTML: false });
	const date1904 = !!book.Workbook?.WBProps?.date1904;
	const blocks = book.SheetNames.flatMap((name, i) => {
		const cells: (XLSX.CellObject | undefined)[][] =
			book.Sheets[name]["!data"] ?? [];
		const rows = Array.from(cells, (row) =>
			Array.from(row ?? [], (cell) => textOf(cell, date1904)),
		);
		return tables(name, rows, i + 1);
	});
	return { blocks, pictures: [] };
}
