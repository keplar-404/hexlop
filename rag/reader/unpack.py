"""Finds out what a file really is (its name can lie) and gets it ready to read."""

import io
import zipfile

import msoffcrypto
import olefile
import pikepdf
import pypdfium2 as pdfium
from msoffcrypto.exceptions import FileFormatError, InvalidKeyError

from . import office, sheets, texts
from .pages import open_image, picture_pdf

MAX_PAGES = 5_000
# What a small zipped file may grow to: more is a trap, or nothing we could read.
MAX_UNZIPPED = 1024**3
OLE = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"
UNREADABLE = {"error": "unreadable"}
LOCKED = {"error": "password"}
TOO_BIG = {"error": "too-big"}


def as_blocks(blocks: list[dict]) -> dict:
    return {"blocks": blocks} if blocks else UNREADABLE


def pdf(data: bytes, password: str = "", changed: bool = False) -> dict:
    """`changed`: the PDF was made here, so it has to be stored for the viewer."""
    try:
        with pikepdf.open(io.BytesIO(data), password=password) as doc:
            if doc.is_encrypted and password:
                copy = io.BytesIO()
                doc.save(copy, encryption=False)
                data, changed = copy.getvalue(), True
    except pikepdf.PasswordError:
        return LOCKED
    except pikepdf.PdfError:
        pass  # damaged: the reader below repairs more kinds of damage
    try:
        count = len(pdfium.PdfDocument(data))
    except pdfium.PdfiumError:
        return UNREADABLE
    if not count:
        return UNREADABLE
    if count > MAX_PAGES:
        return TOO_BIG
    return {"pages": count, **({"pdf": data} if changed else {})}


def through_office(data: bytes, ending: str) -> dict:
    made = office.to_pdf(data, ending)
    return pdf(made, changed=True) if made else UNREADABLE


def zipped(data: bytes) -> dict:
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            if sum(f.file_size for f in z.infolist()) > MAX_UNZIPPED:
                return TOO_BIG
            names = set(z.namelist())
            kind = z.read("mimetype").decode("ascii", "replace") if "mimetype" in names else ""
    except (zipfile.BadZipFile, NotImplementedError, RuntimeError):
        return UNREADABLE
    if any(n.startswith("xl/") for n in names) or "opendocument.spreadsheet" in kind:
        return as_blocks(sheets.workbook(data))
    if any(n.startswith("word/") for n in names):
        return through_office(office.clean_word(data), "docx")
    if any(n.startswith("ppt/") for n in names):
        return through_office(data, "pptx")
    ending = {"opendocument.text": "odt", "opendocument.presentation": "odp"}
    found = next((e for k, e in ending.items() if k in kind), None)
    return through_office(data, found) if found else UNREADABLE


def old_office(data: bytes, password: str) -> dict:
    with olefile.OleFileIO(io.BytesIO(data)) as box:
        has = box.exists
        if has("__properties_version1.0"):
            return as_blocks(texts.outlook(data))
        kind = "xls" if has("Workbook") or has("Book") else "doc" if has("WordDocument") else "ppt"
        encrypted = has("EncryptedPackage")
    try:
        lock = msoffcrypto.OfficeFile(io.BytesIO(data))
        if encrypted or lock.is_encrypted():
            if not password:
                return LOCKED
            open_file = io.BytesIO()
            lock.load_key(password=password)
            lock.decrypt(open_file)
            return unpack(open_file.getvalue(), "", "")
    except InvalidKeyError:
        return LOCKED
    except FileFormatError:
        return UNREADABLE
    return as_blocks(sheets.workbook(data)) if kind == "xls" else through_office(data, kind)


def written(data: bytes, name: str) -> dict:
    text = texts.decode(data)
    if text is None or not text.strip():
        return UNREADABLE
    ending = name.rsplit(".", 1)[-1].lower()
    if ending in {"csv", "tsv"}:
        return as_blocks(sheets.csv_table(text))
    if ending == "eml":
        return as_blocks(texts.eml(data))
    if ending in {"html", "htm"} or text.lstrip()[:15].lower().startswith(("<!doctype html", "<html")):
        return as_blocks(texts.web(text))
    return as_blocks(texts.plain(text))


def unpack(data: bytes, name: str, password: str) -> dict:
    """{"pages", "pdf"?} to read page by page, {"blocks"} when it is text already, or {"error"}."""
    if b"%PDF-" in data[:1024]:
        return pdf(data, password)
    if data[:4] == b"PK\x03\x04":
        return zipped(data)
    if data[:8] == OLE:
        return old_office(data, password)
    if data[:5] == b"{\\rtf":
        return through_office(data, "rtf")
    picture = open_image(data)
    if picture:
        made = picture_pdf(picture)
        return pdf(made, changed=True) if made else {"pages": 1}
    return written(data, name)
