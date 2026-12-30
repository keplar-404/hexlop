"""Opens and draws files in a sandbox of their own: no network, no access to our Modal account, gone afterwards.

A file can be made to take over the program that opens it. Here it would find nothing to steal and nowhere to go.
"""

import io
import json
import zipfile
from pathlib import Path

import modal

from .base import MINUTE, app, opener


@app.function(image=opener)
def prepare() -> None:
    """Never called: it makes the deploy build the sandbox's image, so the first file doesn't wait for it."""


def our_code() -> bytes:
    """The code the sandbox runs, as a zip Python can import from."""
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w") as z:
        for f in Path(__file__).parent.glob("*.py"):
            z.write(f, f"reader/{f.name}")
    return out.getvalue()


def run(job: str, data: bytes, args: dict) -> tuple[object, list[bytes]] | None:
    """None: the program crashed on this file. Raises TimeoutError when it took too long."""
    box = modal.Sandbox.create(
        app=modal.App.lookup("hexlop-rag-files", create_if_missing=True),
        image=opener,
        block_network=True,
        timeout=8 * MINUTE,
        cpu=(1.0, 4.0),
        memory=(2048, 8192),
    )
    try:
        files = box.filesystem
        files.make_directory("/in")
        files.make_directory("/out")
        files.write_bytes(our_code(), "/in/code.zip")
        files.write_bytes(data, "/in/file")
        files.write_text(json.dumps(args), "/in/args.json")
        process = box.exec("python", "-m", "reader.cell", job, env={"PYTHONPATH": "/in/code.zip"}, timeout=6 * MINUTE)
        if process.wait() != 0:
            if process.returncode == -1:
                raise TimeoutError
            # Only the name of the error: the rest could quote the file.
            print(job, "failed:", process.stderr.read().strip().split("\n")[-1].split(":")[0][:80])
            return None
        found = json.loads(files.read_text("/out/result.json"))
        rest = io.BytesIO(files.read_bytes("/out/data"))
        return found["result"], [rest.read(size) for size in found["sizes"]]
    finally:
        box.terminate()


def unpack_file(data: bytes, name: str, password: str) -> dict:
    try:
        done = run("unpack", data, {"name": name, "password": password})
    except TimeoutError:
        return {"error": "too-big"}
    if not done:
        return {"error": "unreadable"}
    result, parts = done
    return {**result, "pdf": parts[0]} if parts else result


def draw_pages(data: bytes, start: int, count: int) -> list[dict]:
    done = run("draw", data, {"start": start, "count": count})
    return [{**page, "image": image} for page, image in zip(*done, strict=True)] if done else []
