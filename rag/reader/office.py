"""Word, PowerPoint and older formats become a PDF, so the page a source points to is the page people see."""

import io
import subprocess
import tempfile
import zipfile
from pathlib import Path

from lxml import etree

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
CONVERT_SECONDS = 240


def accept_changes(xml: bytes) -> bytes:
    """Tracked changes as if accepted: else deleted text would be read as if it were still there."""
    safe = etree.XMLParser(resolve_entities=False, no_network=True, huge_tree=True)
    root = etree.fromstring(xml, safe)
    for gone in root.iter(f"{W}del", f"{W}moveFrom"):
        parent = gone.getparent()
        # A deleted paragraph mark sits in the paragraph's settings and holds no text.
        if parent is not None:
            gone.tag = "gone"
    etree.strip_elements(root, "gone", with_tail=False)
    etree.strip_tags(root, f"{W}ins", f"{W}moveTo")
    return etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)


def clean_word(data: bytes) -> bytes:
    out = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(data)) as old, zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as new:
        for f in old.infolist():
            body = old.read(f)
            if f.filename.startswith("word/") and f.filename.endswith(".xml") and b"<w:" in body:
                if any(t in body for t in (b"<w:del ", b"<w:ins ", b"<w:moveFrom ", b"<w:moveTo ")):
                    body = accept_changes(body)
            new.writestr(f.filename, body)
    return out.getvalue()


def to_pdf(data: bytes, ending: str) -> bytes | None:
    """None: LibreOffice could not open it. ponytail: speaker notes of slides are not exported."""
    with tempfile.TemporaryDirectory() as folder:
        source = Path(folder, f"file.{ending}")
        source.write_bytes(data)
        try:
            subprocess.run(
                [
                    "soffice",
                    f"-env:UserInstallation=file://{folder}/profile",
                    "--headless",
                    "--norestore",
                    "--convert-to",
                    "pdf",
                    "--outdir",
                    folder,
                    str(source),
                ],
                timeout=CONVERT_SECONDS,
                capture_output=True,
                check=False,
            )
        except subprocess.TimeoutExpired:
            return None
        made = Path(folder, "file.pdf")
        return made.read_bytes() if made.exists() else None
