"""The three long jobs: open a file, read some of its pages, embed its passages."""

from .base import MINUTE, app, plain
from .locked import draw_pages, unpack_file
from .main_reader import MainReader
from .search import Embedder
from .second_reader import SecondReader

# The PDF made from an Office file can be bigger than the file itself (100 MB at most).
MAX_BYTES = 400 * 1024 * 1024
JOB = dict(image=plain, timeout=40 * MINUTE, max_containers=20)


def download(url: str) -> bytes:
    import httpx

    out = bytearray()
    with httpx.stream("GET", url, timeout=120) as r:
        r.raise_for_status()
        for part in r.iter_bytes():
            out += part
            if len(out) > MAX_BYTES:
                raise ValueError("The file is too big.")
    return bytes(out)


@app.function(**JOB)
def open_work(url: str, name: str, put: str, password: str = "") -> dict:
    import httpx

    found = unpack_file(download(url), name, password)
    if "error" in found or "blocks" in found:
        return found
    made = found.get("pdf")
    if made:
        httpx.put(put, content=made, headers={"content-type": "application/pdf"}, timeout=300).raise_for_status()
    return {"pages": found["pages"], "converted": bool(made)}


@app.function(**JOB)
def read_work(url: str, name: str, start: int, count: int) -> dict:
    from .reading import read_pages

    pages = draw_pages(download(url), start, count)
    # The pages the file doesn't have after all, or that could not be drawn.
    pages += [{"image": b"", "text": "", "blank": False}] * (count - len(pages))
    return read_pages(pages, start, MainReader().read.remote, SecondReader().read.remote)


@app.function(**JOB)
def embed_work(passages: list[str]) -> dict:
    return {"vectors": Embedder().embed.remote(passages)}
