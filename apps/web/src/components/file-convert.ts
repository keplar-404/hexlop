import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

export type Shown = { url: string; type?: string };

const OOXML = "application/vnd.openxmlformats-officedocument.";
// Old Office type -> what it becomes, so the viewers for the new formats can show it.
const OLD = {
	"application/msword": ["docx", `${OOXML}wordprocessingml.document`],
	"application/vnd.ms-excel": ["xlsx", `${OOXML}spreadsheetml.sheet`],
	"application/vnd.ms-powerpoint": ["pdf", "application/pdf"],
} as const;
const isOld = (type?: string): type is keyof typeof OLD =>
	!!type && type in OLD;

// The converter gets its fonts from a public font site; through our own address (next.config.ts), that
// site never sees the user. Only a font's name is asked for, never anything from the file.
const FONT_SITE = "https://cdn.jsdelivr.net/npm/@expo-google-fonts/";
const ourFonts = (url: RequestInfo | URL) =>
	fetch(String(url).replace(FONT_SITE, "/fonts/office/"));

// Old sheets can hold control characters that XML forbids; one of them would hide the whole sheet.
function cleanXml(zip: Uint8Array) {
	const files = unzipSync(zip);
	for (const path in files)
		if (path.endsWith(".xml"))
			files[path] = strToU8(
				// biome-ignore lint/suspicious/noControlCharactersInRegex: they are what it removes
				strFromU8(files[path]).replace(/[\0-\x08\x0b\x0c\x0e-\x1f]/g, ""),
			);
	return zipSync(files, { level: 1 });
}

async function renew(bytes: Uint8Array, type: keyof typeof OLD) {
	const { Ream, remoteFontProvider } = await import("reamkit");
	const doc = Ream.parse(bytes);
	const [target] = OLD[type];
	return target === "pdf"
		? doc.convert(target, {
				fontProviders: [remoteFontProvider({ fetch: ourFonts })],
			})
		: cleanXml(await doc.convert(target));
}

const local = (parts: BlobPart, type: string) => ({
	url: URL.createObjectURL(new Blob([parts], { type })),
	type,
});

// A file the browser can't draw as it is becomes one it can, here on the user's device. A `blob:` url
// in the answer is the caller's to free.
export async function drawable(url: string, type?: string): Promise<Shown> {
	const heic = type?.startsWith("image/hei");
	const xlsx = OLD["application/vnd.ms-excel"][1];
	const csv = type === "text/csv";
	if (!heic && !csv && type !== xlsx && !isOld(type)) return { url, type };
	const res = await fetch(url);
	if (!res.ok) throw new Error(`File answered ${res.status}`);
	if (heic) {
		// Chrome and Firefox can't show HEIC (docs: npmjs.com/package/heic-to).
		const { heicTo } = await import("heic-to/csp");
		const jpeg = "image/jpeg";
		return local(await heicTo({ blob: await res.blob(), type: jpeg }), jpeg);
	}
	const bytes = new Uint8Array(await res.arrayBuffer());
	if (isOld(type))
		return local(new Uint8Array(await renew(bytes, type)), OLD[type][1]);
	if (csv) {
		const { csvToXlsx } = await import("./file-csv");
		const table = csvToXlsx(new TextDecoder().decode(bytes));
		return table ? local(table, xlsx) : { url, type };
	}
	const { fillFormulas } = await import("./file-formulas");
	const filled = await fillFormulas(bytes).catch((error) => {
		console.warn("formula results not worked out", error);
		return bytes;
	});
	return local(filled, xlsx);
}
