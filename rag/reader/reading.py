"""Reads pages with one model, checks the result, and asks the second model where that isn't enough."""

import io
from collections.abc import Callable

from PIL import Image

from .checks import choose, good_alone
from .parse import from_main, from_second, without_repeats

EMPTY = {"blocks": [], "figures": [], "cut": True}


def cut_out(picture: bytes, box: list[int]) -> bytes:
    with Image.open(io.BytesIO(picture)) as page:
        w, h = page.size
        x1, y1, x2, y2 = box
        out = io.BytesIO()
        page.crop((x1 * w // 1000, y1 * h // 1000, x2 * w // 1000, y2 * h // 1000)).save(out, "JPEG", quality=92)
        return out.getvalue()


def read_pages(pages: list[dict], first: int, main: Callable, second: Callable) -> dict:
    """`main` and `second` take a list of pictures. Returns the blocks, and the pages nobody could read."""

    def ask_second(pictures: list[bytes]) -> list[dict]:
        return [from_second(r) if r else EMPTY for r in second(pictures)] if pictures else []

    drawn = [i for i, p in enumerate(pages) if p["image"] and not p["blank"]]
    a = dict(zip(drawn, (from_main(*r) for r in main([pages[i]["image"] for i in drawn])))) if drawn else {}
    again = [i for i in drawn if not good_alone(a[i], pages[i]["text"])]
    b = dict(zip(again, ask_second([pages[i]["image"] for i in again])))

    kept: dict[int, list[dict] | None] = {}
    for i, page in enumerate(pages):
        if page["blank"]:
            kept[i] = []
        elif i in b:
            kept[i] = choose(a[i], b[i], page["text"])
        else:
            kept[i] = a[i]["blocks"] if i in a else None

    # Charts: the main reader only says where they are. The values are read off a drawing, so never sure.
    charts = [(i, box) for i in drawn if i not in b for box in a[i]["figures"]]
    found = ask_second([cut_out(pages[i]["image"], box) for i, box in charts])
    for (i, box), chart in zip(charts, found):
        for c in chart["blocks"]:
            kept[i] = [*(kept[i] or []), {"kind": c["kind"], "text": c["text"], "box": box, "unsure": True}]

    blocks = [{"page": first + i, **block} for i in kept for block in kept[i] or []]
    return {"blocks": without_repeats(blocks), "gaps": [first + i for i in kept if kept[i] is None]}
