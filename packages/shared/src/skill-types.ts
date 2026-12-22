export const TEXT: Record<string, string> = {
	md: "text/markdown",
	txt: "text/plain",
	json: "application/json",
	yaml: "text/yaml",
	yml: "text/yaml",
	csv: "text/csv",
	py: "text/x-python",
	js: "text/javascript",
	ts: "text/plain",
	sh: "text/x-shellscript",
};

const JPEG = {
	type: "image/jpeg",
	magic: (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
};

export const IMAGE: Record<
	string,
	{ type: string; magic: (b: Uint8Array) => boolean }
> = {
	png: {
		type: "image/png",
		magic: (b) =>
			b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
	},
	jpg: JPEG,
	jpeg: JPEG,
	gif: {
		type: "image/gif",
		magic: (b) => String.fromCharCode(...b.subarray(0, 4)) === "GIF8",
	},
	webp: {
		type: "image/webp",
		magic: (b) =>
			String.fromCharCode(...b.subarray(0, 4)) === "RIFF" &&
			String.fromCharCode(...b.subarray(8, 12)) === "WEBP",
	},
};
