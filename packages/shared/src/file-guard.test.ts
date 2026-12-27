import { expect, test } from "bun:test";
import { isProgram, programName } from "./file-guard";

const bytes = (hex: string, rest = "") =>
	new Uint8Array([...Buffer.from(hex, "hex"), ...Buffer.from(rest)]);

test("programs are known by what is inside, whatever they are called", () => {
	expect(isProgram(bytes("4d5a90000300000004000000ffff"))).toBe(true); // Windows
	expect(isProgram(bytes("7f454c4602010100"))).toBe(true); // Linux
	expect(isProgram(bytes("cffaedfe07000001"))).toBe(true); // macOS
	expect(
		isProgram(
			bytes(
				"",
				"X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!",
			),
		),
	).toBe(true);
});

test("everyday files are not programs", () => {
	expect(isProgram(bytes("89504e470d0a1a0a"))).toBe(false); // png
	expect(isProgram(bytes("25504446", "-1.7"))).toBe(false); // pdf
	expect(isProgram(bytes("504b0304"))).toBe(false); // zip, docx
	expect(isProgram(bytes("d0cf11e0a1b11ae1"))).toBe(false); // old doc
	expect(isProgram(bytes("", "MZ is how this note starts, plain text"))).toBe(
		false,
	);
	expect(isProgram(new Uint8Array())).toBe(false);
});

test("program names are refused before the upload", () => {
	for (const n of ["a.exe", "Report.PDF.EXE ", "x.scr", "app.apk", "s.lnk"])
		expect(programName(n)).toBe(true);
	for (const n of ["a.pdf", "exe.txt", "run.sh", "script.py", "a.zip"])
		expect(programName(n)).toBe(false);
});
