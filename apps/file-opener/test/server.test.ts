// The whole server: each file goes through the door and a process of its own, like in production.
import { afterAll, expect, test } from "bun:test";
import { zipSync } from "fflate";
import sharp from "sharp";
import {
	address,
	ask,
	called,
	draw,
	files,
	open,
	stop,
	stored,
	words,
} from "./storage";

afterAll(stop);

const xml = (text: string) => new TextEncoder().encode(text);
const picture = (width: number, height: number) =>
	sharp({
		create: { width, height, channels: 3, background: "#fff" },
	}).composite([
		{
			input: {
				create: { width: 60, height: 40, channels: 3, background: "#000" },
			},
		},
	]);

test("nobody gets in without the token, and a strange request is refused", async () => {
	expect((await ask("/open", {}, "wrong")).status).toBe(401);
	expect((await ask("/draw", {}, "")).status).toBe(401);
	const body = { url: address, start: 1, count: 1000 };
	expect((await ask("/draw", body)).status).toBe(400);
});

test("a sheet keeps its name, its exact values and dates nobody can misread", async () => {
	files["dates.xlsx"] = Bun.file(`${import.meta.dir}/dates.xlsx`);
	const text = await words("dates.xlsx");
	expect(text).toContain('Sheet "Dates", A1:K2');
	expect(text).toContain("| 2024-03-05 | 2024-03-05 | 2024-03-05 14:30:00 |");
	expect(text).toContain("| 12.5% | 1204.5 | 1234567.891 | 0.000123456 |");
	expect(text).not.toContain("03/05/2024");
});

test("Word: deleted words are gone, merged cells repeat, pictures are drawn", async () => {
	const p = (text: string) => `<w:p><w:r>${text}</w:r></w:p>`;
	const cell = (text: string, how = "") => `<w:tc>${how}${p(text)}</w:tc>`;
	files["lease.docx"] = zipSync({
		"word/document.xml": xml(
			`<w:document>${p("<w:t>Pay </w:t></w:r><w:del><w:r><w:delText>10</w:delText></w:r></w:del><w:r><w:t>20</w:t>")}<w:tbl><w:tr>${cell("<w:t>Year</w:t>", '<w:gridSpan w:val="2"/>')}</w:tr><w:tr>${cell("<w:t>a</w:t>")}${cell("<w:t>b|c</w:t>")}</w:tr></w:tbl>${p('<w:lastRenderedPageBreak/><a:blip r:embed="r1"/><a:blip r:embed="r2"/>')}</w:document>`,
		),
		"word/_rels/document.xml.rels": xml(
			'<Relationships><Relationship Id="r1" Target="media/scan.png"/><Relationship Id="r2" Target="media/icon.png"/></Relationships>',
		),
		"word/media/scan.png": await picture(400, 300).png().toBuffer(),
		"word/media/icon.png": await picture(64, 48).png().toBuffer(),
	});
	expect(await open("lease.docx")).toEqual({
		pictures: [2, 2],
		blocks: [
			{ page: 1, kind: "text", text: "Pay 20" },
			{
				page: 1,
				kind: "table",
				text: "| Year | Year |\n| --- | --- |\n| a | b\\|c |",
			},
		],
	});
	const [scan, icon] = await draw("lease.docx", 2);
	expect(scan).toMatchObject({ page: 2, blank: false });
	expect(scan.image).toStartWith("/9j/");
	expect(icon).toMatchObject({ page: 2, blank: true, image: "" });
});

test("CSV and emails come out as text", async () => {
	files["pay.csv"] = 'Name;Pay\n"Smith; Jo";1.234,50\n';
	files["mail.eml"] =
		"Subject: Offer\r\nFrom: a@b.c\r\nContent-Type: text/plain\r\n\r\n40 euro\r\n";
	// Its subject the old way with a zero at the end, its text as Unicode.
	files["mail.msg"] = Bun.file(`${import.meta.dir}/mail.msg`);
	expect(await words("pay.csv")).toContain("| 2 | Smith; Jo | 1.234,50 |");
	expect(await words("mail.eml")).toContain("40 euro");
	expect(await words("mail.msg")).toBe("# Crane\nSubject: Crane\nDock 9 ü Mai");
});

test("a web page is read, and no address in it is called", async () => {
	files["page.html"] =
		`<html><script src="${address}spy"></script><h1>Refunds</h1><img src="${address}spy"><p>30<br>days`;
	expect(await words("page.html")).toBe("# Refunds\n30\ndays");
	expect(called).not.toContain("spy");
});

test("a TIFF becomes a PDF that can be shown and drawn", async () => {
	files["fax.tiff"] = await picture(400, 300).tiff().toBuffer();
	expect(await open("fax.tiff")).toEqual({ pages: 1, converted: true });
	const [page, none] = await draw("view-fax.tiff", 2);
	expect(page.image).toStartWith("/9j/");
	expect(page.blank).toBe(false);
	expect(none).toMatchObject({ image: "", blank: false });
});

test("a PDF with a password: asked for, then a copy without it", async () => {
	files["locked.pdf"] = Bun.file(`${import.meta.dir}/locked.pdf`);
	expect(await open("locked.pdf")).toEqual({ error: "password" });
	expect(await open("locked.pdf", "wrong")).toEqual({ error: "password" });
	expect(await open("locked.pdf", "abc")).toEqual({
		pages: 1,
		converted: true,
	});
	const copy = Buffer.from(stored.get("view-locked.pdf") ?? []);
	expect(copy.includes("/Encrypt")).toBe(false);
	expect((await draw("view-locked.pdf"))[0].text).not.toBe("");
});

test("a broken file is refused, a missing one is asked for again", async () => {
	files["fake.pdf"] = "MZ\0 not a PDF";
	expect(await open("fake.pdf")).toEqual({ error: "unreadable" });
	const body = { url: `${address}gone`, put: address };
	expect((await ask("/open", body)).status).toBe(502);
});

test("more files than places: some are told to wait, none is lost", async () => {
	files["note.txt"] = "Plain words";
	const body = { url: `${address}note.txt`, put: address };
	const all = await Promise.all(
		Array.from({ length: 20 }, () => ask("/open", body)),
	);
	const codes = all.map((r) => r.status);
	expect(new Set(codes)).toEqual(new Set([200, 503]));
	expect((await ask("/open", body)).status).toBe(200);
});
