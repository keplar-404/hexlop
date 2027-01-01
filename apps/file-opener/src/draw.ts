// Pages, photos and the pictures inside Office files, as pictures for the reading model.
import type { Page } from "@repo/shared/file-opener";
import { kindOf } from "./kind";
import { readOffice } from "./office";
import { partOf } from "./office/parcel";
import { drawPdf } from "./pdf";
import { isSmall, toJpeg } from "./picture";

const empty = (page: number): Page => ({
	image: "",
	text: "",
	blank: false,
	page,
});

async function drawPhoto(data: Uint8Array, page: number): Promise<Page> {
	const { jpeg, blank } = await toJpeg(data);
	return { image: jpeg.toString("base64"), text: "", blank, page };
}

async function drawer(data: Uint8Array): Promise<(n: number) => Promise<Page>> {
	const kind = kindOf(data);
	if (kind === "pdf") return drawPdf(data);
	if (kind === "photo") return (n) => drawPhoto(n === 1 ? data : EMPTY, n);
	const { pictures } = readOffice(data);
	return async (n) => {
		const { path, page } = pictures[n - 1];
		const picture = partOf(data, path);
		// An icon has nothing to read; it is not worth asking a model.
		if (await isSmall(picture)) return { ...empty(page), blank: true };
		return drawPhoto(picture, page).catch(() => empty(page));
	};
}
const EMPTY = new Uint8Array();

/** Always `count` pages: one the file doesn't have, or that can't be drawn, has no picture. */
export async function draw(data: Uint8Array, start: number, count: number) {
	const one = await drawer(data).catch(() => null);
	const pages: Page[] = [];
	for (let n = start; n < start + count; n++)
		pages.push(one ? await one(n).catch(() => empty(n)) : empty(n));
	return pages;
}
