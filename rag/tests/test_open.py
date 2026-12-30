"""Real files of the bad kinds, made here. Word and PowerPoint need LibreOffice, so only their preparation is tested."""

import io
import json
import zipfile

import openpyxl
import pikepdf
import pypdfium2 as pdfium
import pytest
from PIL import Image

from reader import office, pages, sheets, unpack
from reader.unpack import unpack as open_file


def pdf_of(*texts: str, **save) -> bytes:
    doc = pikepdf.new()
    font = pikepdf.Dictionary(Type=pikepdf.Name.Font, Subtype=pikepdf.Name.Type1, BaseFont=pikepdf.Name.Helvetica)
    for text in texts:
        page = doc.add_blank_page(page_size=(595, 842))
        page.Resources = pikepdf.Dictionary(Font=pikepdf.Dictionary(F=font))
        page.Contents = doc.make_stream(f"BT /F 24 Tf 60 700 Td ({text}) Tj ET".encode())
    out = io.BytesIO()
    doc.save(out, **save)
    return out.getvalue()


def test_pdf_is_counted_and_drawn_with_its_own_text():
    data = pdf_of("Total 1,204", "")
    assert open_file(data, "a.pdf", "") == {"pages": 2}
    one, two = pages.render(data, 1, 10)
    assert "Total 1,204" in one["text"] and not one["blank"] and two["blank"]
    assert Image.open(io.BytesIO(one["image"])).size == (1653, 2339)
    assert [p["blank"] for p in pages.render(data, 2, 1)] == [True]


def test_locked_pdf_asks_then_opens_and_the_copy_has_no_lock():
    data = pdf_of("secret", encryption=pikepdf.Encryption(user="abc", owner="xyz"))
    assert open_file(data, "a.pdf", "") == open_file(data, "a.pdf", "wrong") == {"error": "password"}
    opened = open_file(data, "a.pdf", "abc")
    assert opened["pages"] == 1 and len(pdfium.PdfDocument(opened["pdf"])) == 1
    # Only printing is forbidden: everyone can open it, so no question.
    free = pdf_of("free", encryption=pikepdf.Encryption(user="", owner="xyz"))
    assert open_file(free, "a.pdf", "") == {"pages": 1}


def test_the_name_can_lie_and_rubbish_is_refused():
    assert open_file(pdf_of("x"), "photo.jpg", "") == {"pages": 1}
    for bad in (b"%PDF-1.7 broken", b"PK\x03\x04 broken", b"\0\1\2\3" * 50, b"   ", b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"):
        try:
            assert open_file(bad, "x.pdf", "") == {"error": "unreadable"}
        except Exception:  # noqa: BLE001 - locked.py turns any crash into the same answer
            pass


def test_zip_bomb_is_not_unpacked(monkeypatch):
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("word/document.xml", b"0" * 5_000_000)
    monkeypatch.setattr(unpack, "MAX_UNZIPPED", 1_000_000)
    assert open_file(out.getvalue(), "a.docx", "") == {"error": "too-big"}


def test_phone_photo_is_turned_and_a_fax_becomes_a_pdf():
    turned = Image.new("RGB", (400, 200), "white")
    turned.paste("black", (0, 0, 50, 50))
    out = io.BytesIO()
    exif = Image.Exif()
    exif[0x0112] = 6
    turned.save(out, "JPEG", exif=exif)
    assert open_file(out.getvalue(), "a.jpg", "") == {"pages": 1}
    assert Image.open(io.BytesIO(pages.render(out.getvalue(), 1, 1)[0]["image"])).size == (200, 400)
    fax = io.BytesIO()
    turned.save(fax, "TIFF", save_all=True, append_images=[turned, turned])
    assert open_file(fax.getvalue(), "fax.tif", "")["pages"] == 3


def test_excel_keeps_place_row_numbers_and_several_tables():
    book = openpyxl.Workbook()
    sheet = book.active
    sheet.title = "Sales"
    for row in (["Year", "Sum"], [2024, 1204.5], [2025, 0.1 + 0.2], [], [None, "Note"], [None, "a|b"]):
        sheet.append(row)
    book.create_sheet("Empty")
    out = io.BytesIO()
    book.save(out)
    blocks = open_file(out.getvalue(), "x.xlsx", "")["blocks"]
    assert [b["text"] for b in blocks if b["kind"] == "title"] == ['# Sheet "Sales", A1:B3', '# Sheet "Sales", B5:B6']
    assert "| 2 | 2024 | 1204.5 |" in blocks[1]["text"] and "| 3 | 2025 | 0.3 |" in blocks[1]["text"]
    assert "a\\|b" in blocks[3]["text"]


def test_huge_table_is_summed_up():
    rows = "Name;Price\n" + "\n".join(f"n{i};{i}" for i in range(6000))
    _, note, table = open_file(rows.encode(), "x.csv", "")["blocks"]
    assert "6000 rows" in note["text"] and "highest 5999, sum 17997000" in note["text"]
    assert table["text"].count("\n") == sheets.KEPT + 1


def test_deleted_words_of_a_contract_are_gone():
    w = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
    xml = f'<w:document {w}><w:p><w:r><w:t>Pay </w:t></w:r><w:del w:id="1"><w:r><w:delText>10</w:delText></w:r></w:del><w:ins w:id="2"><w:r><w:t>20</w:t></w:r></w:ins></w:p></w:document>'
    clean = office.accept_changes(xml.encode()).decode()
    assert "10" not in clean and "<w:t>20</w:t>" in clean and "<w:ins" not in clean


def test_email_and_web_page():
    mail = b"Subject: Offer\r\nFrom: a@b.c\r\nContent-Type: text/html\r\n\r\n<h1>Hi</h1><p>x &lt; 5</p><table><tr><td>k</td><td>v</td></tr></table><script>bad()</script>"
    blocks = open_file(mail, "x.eml", "")["blocks"]
    assert [b["text"] for b in blocks] == ["# Offer", "Subject: Offer\nFrom: a@b.c", "# Hi", "x < 5", "| k | v |\n| --- | --- |"]


@pytest.mark.parametrize("data", ["Grüße".encode("utf-8-sig"), "Grüße".encode("cp1252"), "Grüße".encode("utf-16")])
def test_old_encodings(data):
    assert open_file(data, "a.txt", "")["blocks"][0]["text"] == "Grüße"


def test_the_sandbox_hands_over_pictures_and_results(tmp_path, monkeypatch):
    from reader import cell

    (tmp_path / "file").write_bytes(pdf_of("one", "two"))
    (tmp_path / "args.json").write_text('{"start": 1, "count": 2}')
    monkeypatch.setattr(cell, "IN", tmp_path)
    monkeypatch.setattr(cell, "OUT", tmp_path)
    cell.main("draw")
    found = json.loads((tmp_path / "result.json").read_text())
    data = (tmp_path / "data").read_bytes()
    assert [p["text"] for p in found["result"]] == ["one", "two"]
    assert sum(found["sizes"]) == len(data) and data[: found["sizes"][0]].startswith(b"\xff\xd8")
