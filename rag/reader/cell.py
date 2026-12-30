"""Runs inside the locked sandbox (locked.py): takes /in, leaves /out. Knows nothing of Modal."""

import json
import sys
from pathlib import Path

IN, OUT = Path("/in"), Path("/out")


def main(job: str) -> None:
    data = (IN / "file").read_bytes()
    args = json.loads((IN / "args.json").read_text())
    if job == "unpack":
        from .unpack import unpack

        result = unpack(data, **args)
        parts = [result.pop("pdf")] if "pdf" in result else []
    else:
        from .pages import render

        result = render(data, **args)
        parts = [page.pop("image") for page in result]
    # All pictures in one file, with their lengths: one trip instead of ten.
    (OUT / "data").write_bytes(b"".join(parts))
    (OUT / "result.json").write_text(json.dumps({"result": result, "sizes": [len(p) for p in parts]}))


if __name__ == "__main__":
    main(sys.argv[1])
