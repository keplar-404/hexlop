import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

type Files = Record<string, Uint8Array>;

// ponytail: calculates on the page's thread (60,000 formulas take about 1 s); move it to a worker if
// people open bigger sheets without saved results.
const MAX_BYTES = 10_000_000;

const FORMULA = String.raw`<f\b(?:[^>]*\/>|[^>]*>[^<]*<\/f>)`;
// A formula cell with no saved result. A saved empty text (t="str") is a result.
const BLANK = new RegExp(
	String.raw`<c\b((?![^>]*\bt="str")[^>]*)>(${FORMULA})(?:<v\s*\/>|<v>\s*<\/v>)?<\/c>`,
	"g",
);
const DONE = new RegExp(
	String.raw`<c\b([^>]*)>${FORMULA}<v>([^<]*)<\/v><\/c>`,
	"g",
);
// The engine doesn't know the function: blank is more honest than an error Excel wouldn't show.
const UNKNOWN = /^#(NAME\?|N\/IMPL)/;

const attr = (tag: string, name: string) =>
	new RegExp(String.raw`\s${name}="([^"]*)"`).exec(tag)?.[1] ?? "";

// Sheet name -> its file in the workbook.
function sheetFiles(files: Files) {
	const text = (path: string) => strFromU8(files[path] ?? new Uint8Array());
	const targets = new Map(
		[
			...text("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b[^>]*>/g),
		].map(([tag]) => [
			attr(tag, "Id"),
			`xl/${attr(tag, "Target").replace(/^\/?(xl\/)?/, "")}`,
		]),
	);
	return new Map(
		[...text("xl/workbook.xml").matchAll(/<sheet\b[^>]*>/g)].map(([tag]) => [
			attr(tag, "name")
				.replaceAll("&quot;", '"')
				.replace(/&(apos|#39);/g, "'"),
			targets.get(attr(tag, "r:id")) ?? "",
		]),
	);
}

// Programs such as Python's openpyxl save formulas without results, and the viewer shows saved results
// only. Works them out here in the browser and returns a copy; everything else in the file stays as it is.
export async function fillFormulas(bytes: Uint8Array<ArrayBuffer>) {
	if (bytes.length > MAX_BYTES) return bytes;
	const files: Files = unzipSync(bytes);
	const blank = [...sheetFiles(files)].filter(
		([, path]) => files[path] && strFromU8(files[path]).search(BLANK) >= 0,
	);
	if (!blank.length) return bytes;

	const { default: init, Model } = await import("@ironcalc/wasm-xlsx");
	await init();
	const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
	const model = Model.fromXlsx(bytes, "book", "en", zone, "en");
	let solved: Files;
	try {
		model.evaluate();
		solved = unzipSync(model.toXlsx());
	} finally {
		model.free();
	}
	const solvedFiles = sheetFiles(solved);
	for (const [name, path] of blank) {
		const sheet = solved[solvedFiles.get(name) ?? ""];
		if (!sheet) continue;
		const results = new Map(
			[...strFromU8(sheet).matchAll(DONE)].map(([, cell, value]) => [
				attr(cell, "r"),
				{ type: attr(cell, "t"), value },
			]),
		);
		files[path] = strToU8(
			strFromU8(files[path]).replace(BLANK, (whole, cell, formula) => {
				const hit = results.get(attr(cell, "r"));
				if (!hit || UNKNOWN.test(hit.value)) return whole;
				const type = hit.type ? ` t="${hit.type}"` : "";
				return `<c${cell.replace(/\st="[^"]*"/, "")}${type}>${formula}<v>${hit.value}</v></c>`;
			}),
		);
	}
	return zipSync(files, { level: 1 });
}
