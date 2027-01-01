// PDFs, by Google's PDFium: the engine in Chrome, as WebAssembly, so a file that breaks it breaks nothing else.
import { PDFiumLibrary, type PDFiumPage } from "@hyzyla/pdfium";
import type { Page } from "@repo/shared/file-opener";
import { type Made, Refused } from "./made";
import { DPI, LONGEST, onlyOneColor, rawToJpeg } from "./picture";

const MAX_PAGES = 5000;
const NO_PASSWORD = 3; // FPDF_REMOVE_SECURITY

const engine = () => PDFiumLibrary.init();

export async function openPdf(
	data: Uint8Array,
	password: string,
): Promise<Made> {
	const lib = await engine();
	try {
		const doc = await lib.loadDocument(data, password);
		const pages = doc.getPageCount();
		if (!pages) throw new Refused("unreadable");
		if (pages > MAX_PAGES) throw new Refused("too-big");
		if (!password) return { pages, converted: false };
		// Browsers and the next step can't ask for the password again: they get a copy without it.
		return { pages, converted: true, view: unlocked(lib, doc) };
	} catch (e) {
		if ((e as Error).message.startsWith("Password"))
			throw new Refused("password");
		throw e;
	}
}

type Doc = Awaited<ReturnType<PDFiumLibrary["loadDocument"]>>;

// The package has no words for saving, so this asks the engine itself.
function unlocked(lib: PDFiumLibrary, doc: Doc) {
	// biome-ignore lint/suspicious/noExplicitAny: the package keeps the engine and its handles private
	const [m, handle] = [(lib as any).module, (doc as any).documentIdx];
	const parts: Uint8Array[] = [];
	const write = m.addFunction((_: number, at: number, size: number) => {
		parts.push(m.HEAPU8.slice(at, at + size));
		return 1;
	}, "iiii");
	// FPDF_FILEWRITE: its version, then the function that takes the bytes.
	const writer = m.wasmExports.malloc(8);
	new Int32Array(m.HEAPU8.buffer, writer, 2).set([1, write]);
	if (!m._FPDF_SaveAsCopy(handle, writer, NO_PASSWORD))
		throw new Error("not saved");
	return Buffer.concat(parts);
}

// A scan whose picture the engine can't read comes out white: that is a page not read, not an empty one.
function pictureMissing(page: PDFiumPage) {
	for (const o of page.objects())
		if (o.type === "image") {
			// biome-ignore lint/suspicious/noExplicitAny: private in the package
			const { module, objectIdx } = o as any;
			const bitmap = module._FPDFImageObj_GetBitmap(objectIdx);
			if (!bitmap) return true;
			module._FPDFBitmap_Destroy(bitmap);
		}
	return false;
}

export async function drawPdf(data: Uint8Array) {
	const doc = await (await engine()).loadDocument(data);
	return async (n: number): Promise<Page> => {
		const page = doc.getPage(n - 1);
		try {
			const text = page.getText();
			const { originalWidth: w, originalHeight: h } = page.getOriginalSize();
			const drawn = await page.render({
				scale: Math.min(DPI / 72, LONGEST / Math.max(w, h)),
				render: "bitmap",
				renderFormFields: true,
			});
			const blank = !text.trim() && onlyOneColor(drawn.data);
			if (blank && pictureMissing(page))
				return { image: "", text, blank: false, page: n };
			const jpeg = await rawToJpeg(drawn);
			return { image: jpeg.toString("base64"), text, blank, page: n };
		} finally {
			page.close();
		}
	};
}
