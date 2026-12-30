"""Plain text, Markdown, web pages, JSON and emails: no reader model needed."""

import email
import email.policy
import io
import re

import olefile

from .markup import page_blocks

# Text has no pages; a source still has to say roughly where. About one printed page.
PAGE = 3_000


def decode(data: bytes) -> str | None:
    """None: not text at all."""
    if data[:2] in (b"\xff\xfe", b"\xfe\xff"):
        return data.decode("utf-16", "replace")
    if b"\0" in data:
        return None
    try:
        return data.decode("utf-8-sig")
    except UnicodeDecodeError:
        # What Windows programs in the West write. ponytail: other old encodings come out wrong, charset-normalizer when one shows up
        return data.decode("cp1252", "replace")


def paged(blocks: list[dict]) -> list[dict]:
    size = 0
    for b in blocks:
        b["page"] = 1 + size // PAGE
        size += len(b["text"])
    return blocks


def plain(text: str) -> list[dict]:
    out = []
    for part in re.split(r"\n\s*\n", text.replace("\r\n", "\n")):
        part = part.strip("\n")
        if not part.strip():
            continue
        head, _, rest = part.partition("\n")
        if re.match(r"#{1,6} \S", head):
            out.append({"kind": "title", "text": head})
            part = rest
        lines = part.split("\n")
        is_table = len(lines) > 2 and re.fullmatch(r"\|[\s:|-]+\|", lines[1].strip())
        # A log or a dump can be one endless part: cut, so each piece gets its own page.
        for i in range(0, len(part), PAGE if not is_table else len(part) or 1):
            piece = part[i : i + PAGE] if not is_table else part
            if piece.strip():
                out.append({"kind": "table" if is_table else "text", "text": piece})
    return paged(out)


def web(text: str) -> list[dict]:
    return paged(page_blocks(text))


def letter(heads: dict[str, str], body: list[dict], attached: list[str]) -> list[dict]:
    top = "\n".join(f"{k}: {v}" for k, v in heads.items() if v)
    out = [{"kind": "title", "text": f"# {heads.get('Subject') or 'Email'}"}, {"kind": "text", "text": top}, *body]
    if attached:
        names = ", ".join(attached)
        out.append({"kind": "text", "text": f"Attached files, not read (add them to the library themselves): {names}"})
    return paged(out)


def eml(data: bytes) -> list[dict]:
    mail = email.message_from_bytes(data, policy=email.policy.default)
    heads = {k: str(mail.get(k, "")) for k in ("Subject", "From", "To", "Cc", "Date")}
    part = mail.get_body(("html", "plain"))
    text = part.get_content() if part else ""
    body = page_blocks(text) if part and part.get_content_subtype() == "html" else plain(text)
    return letter(heads, body, [a.get_filename() or "unnamed" for a in mail.iter_attachments()])


# Where Outlook keeps each thing in a .msg file (the numbers are its own property names).
OUTLOOK = {"Subject": "0037", "From": "0C1A", "To": "0E04", "Cc": "0E03"}


def outlook(data: bytes) -> list[dict]:
    with olefile.OleFileIO(io.BytesIO(data)) as box:

        def read(name: str, folder: list[str] = []) -> str:
            for kind, code in (("001F", "utf-16-le"), ("001E", "cp1252")):
                path = [*folder, f"__substg1.0_{name}{kind}"]
                if box.exists(path):
                    return box.openstream(path).read().decode(code, "replace").strip("\0")
            return ""

        folders = [f for f in box.listdir(streams=False, storages=True) if len(f) == 1 and f[0].startswith("__attach")]
        attached = [read("3707", f) or read("3704", f) or "unnamed" for f in folders]
        return letter({k: read(v) for k, v in OUTLOOK.items()}, plain(read("1000")), attached)
