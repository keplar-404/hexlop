// What a file really is: by its first bytes, because its name can lie.
export type Kind =
	| "pdf"
	| "zip" // Word, Excel, PowerPoint and LibreOffice
	| "ole" // the same before 2007, or with a password, and Outlook
	| "rtf"
	| "photo" // a picture browsers show
	| "scan" // a picture they don't show: it becomes a PDF
	| "text";

const STARTS: [string, Kind][] = [
	["PK\x03\x04", "zip"],
	["\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1", "ole"],
	["{\\rtf", "rtf"],
	["\xff\xd8\xff", "photo"],
	["\x89PNG", "photo"],
	["GIF8", "photo"],
	["II*\0", "scan"],
	["MM\0*", "scan"],
];

export function kindOf(data: Uint8Array): Kind {
	const top = Buffer.from(data.subarray(0, 1024)).toString("latin1");
	if (top.includes("%PDF-")) return "pdf";
	const known = STARTS.find(([start]) => top.startsWith(start));
	if (known) return known[1];
	if (top.startsWith("RIFF") && top.startsWith("WEBP", 8)) return "photo";
	if (top.startsWith("BM") && top.startsWith("\0\0\0\0", 6)) return "scan";
	// Photos of phones: AVIF browsers show, the HEIC of iPhones most don't.
	if (top.startsWith("ftyp", 4)) {
		if (/^avi[fs]/.test(top.slice(8))) return "photo";
		if (/^(hei|hev|mif1|msf1)/.test(top.slice(8)))
			return top.slice(0, 64).includes("avif") ? "photo" : "scan";
	}
	return "text";
}
