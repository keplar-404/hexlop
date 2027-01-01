// TIFF, BMP and HEIC, which browsers don't show, become a PDF with one picture a page.
import sharp from "sharp";
import { type Made, Refused } from "./made";
import { DPI, toJpeg } from "./picture";

const MAX_PAGES = 1000;

type Sheet = { jpeg: Buffer; width: number; height: number };

function pdfOf(sheets: Sheet[]) {
	const parts: Buffer[] = [];
	const places: number[] = [];
	let size = 0;
	const put = (b: Buffer | string) => {
		const bytes = Buffer.from(b as string);
		parts.push(bytes);
		size += bytes.length;
	};
	const object = (n: number, head: string, body?: Buffer | string) => {
		places[n] = size;
		put(`${n} 0 obj\n<<${head}>>\n`);
		if (body !== undefined) {
			put("stream\n");
			put(body);
			put("\nendstream\n");
		}
		put("endobj\n");
	};
	put("%PDF-1.4\n");
	object(1, "/Type/Catalog/Pages 2 0 R");
	const kids = sheets.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
	object(2, `/Type/Pages/Count ${sheets.length}/Kids[${kids}]`);
	sheets.forEach(({ jpeg, width, height }, i) => {
		const n = 3 + i * 3;
		const [w, h] = [width, height].map((v) => ((v * 72) / DPI).toFixed(2));
		const show = `q ${w} 0 0 ${h} 0 0 cm /P Do Q`;
		object(
			n,
			`/Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Contents ${n + 1} 0 R/Resources<</XObject<</P ${n + 2} 0 R>>>>`,
		);
		object(n + 1, `/Length ${show.length}`, show);
		object(
			n + 2,
			`/Type/XObject/Subtype/Image/Width ${width}/Height ${height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.length}`,
			jpeg,
		);
	});
	const start = size;
	const lines = places
		.slice(1)
		.map((at) => `${String(at).padStart(10, "0")} 00000 n \n`);
	put(`xref\n0 ${places.length}\n0000000000 65535 f \n${lines.join("")}`);
	put(
		`trailer\n<</Size ${places.length}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`,
	);
	return Buffer.concat(parts);
}

export async function openScan(data: Uint8Array): Promise<Made> {
	// "II" or "MM". Of the pictures in a HEIC only the main one is the photo.
	const tiff = data[0] === data[1] && data[0] !== 0;
	const count = tiff ? ((await sharp(data).metadata()).pages ?? 1) : 1;
	if (count > MAX_PAGES) throw new Refused("too-big");
	const sheets: Sheet[] = [];
	for (let page = 0; page < count; page++)
		sheets.push(await toJpeg(data, page));
	return { pages: count, converted: true, view: pdfOf(sheets) };
}
