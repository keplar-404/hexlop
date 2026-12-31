// Photos and scans as JPEG, upright and no bigger than the reading model can use.
import decodeHeic from "heic-decode";
import sharp, { type Channels, type Sharp } from "sharp";
import { bmp } from "./bmp";

/** Sharp enough for small print. */
export const DPI = 200;
export const LONGEST = 4096;

type Raw = { data: Uint8Array; width: number; height: number };

const jpegOf = (picture: Sharp) =>
	picture
		.autoOrient()
		.resize(LONGEST, LONGEST, { fit: "inside", withoutEnlargement: true })
		.flatten({ background: "#fff" })
		.toColourspace("srgb")
		.jpeg({ quality: 85 });

const raw = ({ data, width, height }: Raw) =>
	sharp(data, {
		raw: {
			width,
			height,
			channels: (data.length / width / height) as Channels,
		},
	});

export const rawToJpeg = (picture: Raw) => jpegOf(raw(picture)).toBuffer();

/** A page of one color holds nothing to read. `data`: 4 bytes a dot. */
export function onlyOneColor(data: Uint8Array) {
	let low = 255;
	let high = 0;
	for (let i = 0; i < data.length; i++) {
		if (i % 4 === 3) continue;
		const v = data[i];
		if (v < low) low = v;
		if (v > high) high = v;
		if (high - low >= 8) return false;
	}
	return true;
}

/** Sharp has no reader for BMP, nor for the HEIC of iPhones. */
async function openPicture(data: Uint8Array, page: number) {
	if (data[0] === 0x42 && data[1] === 0x4d) return raw(bmp(data));
	const picture = sharp(data, { page });
	if ((await picture.metadata()).compression !== "hevc") return picture;
	const heic = await decodeHeic({ buffer: data });
	return raw({ ...heic, data: new Uint8Array(heic.data) });
}

export async function toJpeg(data: Uint8Array, page = 0) {
	const picture = await openPicture(data, page);
	const { data: jpeg, info } = await jpegOf(picture).toBuffer({
		resolveWithObject: true,
	});
	const { channels } = await sharp(jpeg).stats();
	const blank = channels.every((c) => c.max - c.min < 8);
	return { jpeg, blank, width: info.width, height: info.height };
}

export async function isSmall(data: Uint8Array) {
	const { width = 0, height = 0 } = await sharp(data)
		.metadata()
		.catch(() => ({ width: 9999, height: 9999 }));
	return width < 100 || height < 50;
}
