"""What the two reader models answer, as blocks of the library."""

import json
import re

from .markup import to_text

HEADS = {"title", "doc_title", "paragraph_title"}
EDGES = {"header", "footer", "header_image", "footer_image", "number", "page_number"}
PICTURES = {"figure", "image", "chart"}
# A picture smaller than this share of the page is a logo or an icon.
MIN_PICTURE = 0.02


def to_box(raw, width: float = 1000, height: float = 1000) -> list[int] | None:
    try:
        x1, y1, x2, y2 = (float(v) for v in raw)
    except (TypeError, ValueError):
        return None
    box = [round(min(max(v / size, 0), 1) * 1000) for v, size in ((x1, width), (y1, height), (x2, width), (y2, height))]
    return box if box[2] > box[0] and box[3] > box[1] else None


def to_block(label: str, content: str, box: list[int] | None) -> dict | None:
    kind, text = to_text(content)
    if not text:
        return None
    if label in HEADS:
        kind, text = "title", "# " + re.sub(r"\s+", " ", text).lstrip("# ")
    return {"kind": kind, "text": text, **({"box": box} if box else {}), **({"edge": True} if label in EDGES else {})}


def reading(items, cut: bool) -> dict:
    blocks, figures = [], []
    for label, content, box in items:
        block = to_block(label, content, box)
        if block:
            blocks.append(block)
        elif label in PICTURES and box and (box[2] - box[0]) * (box[3] - box[1]) >= MIN_PICTURE * 1e6:
            figures.append(box)
    return {"blocks": blocks, "figures": figures, "cut": cut}


def elements(answer: str):
    """Every complete element, also from an answer that broke off in the middle."""
    decoder = json.JSONDecoder(strict=False)
    at = 0
    while (at := answer.find("{", at)) >= 0:
        try:
            found, at = decoder.raw_decode(answer, at)
        except json.JSONDecodeError:
            at += 1
            continue
        if "bbox" in found or "category" in found:
            yield found
        else:
            yield from (e for v in found.values() if isinstance(v, list) for e in v if isinstance(e, dict))


def from_main(answer: str, cut: bool) -> dict:
    items = ((str(e.get("category", "text")), str(e.get("text") or ""), to_box(e.get("bbox"))) for e in elements(answer))
    return reading(items, cut)


def from_second(page: dict) -> dict:
    size = page["width"], page["height"]
    items = (
        (b["block_label"], b["block_content"] or "", to_box(b["block_bbox"], *size)) for b in page["parsing_res_list"]
    )
    return reading(items, False)


def without_repeats(blocks: list[dict]) -> list[dict]:
    """The same line at the top or bottom of every page is kept once; its page number doesn't make it new."""
    met = set()
    out = []
    for b in blocks:
        if b.pop("edge", False):
            line = re.sub(r"[\d\s]+", "", b["text"])
            if not line or line in met:
                continue
            met.add(line)
        out.append(b)
    return out
