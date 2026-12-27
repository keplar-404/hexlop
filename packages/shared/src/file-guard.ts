export const NO_PROGRAMS =
	"Programs and installers can't be stored here: they can carry viruses.";

const NAMES = /\.(exe|scr|pif|msi|lnk|hta|vbs|jar|apk|dmg|iso)$/i;
export const programName = (name: string) => NAMES.test(name.trim());

// Windows shortcut, Linux, macOS (four byte orders), Java or macOS universal, Android.
const STARTS = [
	"4c0000000114020000000000c0000000",
	"7f454c46",
	"feedface",
	"feedfacf",
	"cefaedfe",
	"cffaedfe",
	"cafebabe",
	"6465780a",
];
const EICAR = "EICAR-STANDARD-ANTIVIRUS-TEST-FILE";

// The file's first bytes say what it is, whatever its name and type claim.
// ponytail: knows programs, not viruses inside documents or zips; a ClamAV service would find those.
export function isProgram(head: Uint8Array) {
	const start = Buffer.from(head.subarray(0, 16)).toString("hex");
	return (
		// Windows: "MZ", then binary. A text that starts with MZ has no zero bytes.
		(start.startsWith("4d5a") && head.subarray(2, 64).includes(0)) ||
		STARTS.some((s) => start.startsWith(s)) ||
		Buffer.from(head.subarray(0, 200)).toString("latin1").includes(EICAR)
	);
}
