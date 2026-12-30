"""Never trusts one reader: compares what it read with the file's own text, or with a second reader."""

import re
from collections import Counter

NUMBER = re.compile(r"\d(?:[\d.,'’]*\d)?")
# Chinese, Japanese and Korean have no spaces: each sign counts as a word.
WORD = re.compile(r"[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]|[^\W\d_]{3,}")
# Signs that a file's hidden text is broken: replacement marks, private signs, control signs.
BROKEN = re.compile(r"[\ufffd\ue000-\uf8ff\x00-\x08\x0e-\x1f]")


def numbers(text: str) -> Counter:
    return Counter(re.sub(r"\D", "", n) for n in NUMBER.findall(text))


def tokens(text: str) -> Counter:
    return Counter(WORD.findall(text.lower())) + numbers(text)


def seen(wanted: str, got: str) -> float:
    """The share of `wanted` that is in `got`."""
    want = tokens(wanted)
    return sum((want & tokens(got)).values()) / max(1, sum(want.values()))


def agree(a: str, b: str) -> float:
    return min(seen(a, b), seen(b, a))


def usable(own: str) -> bool:
    return sum(tokens(own).values()) >= 20 and len(BROKEN.findall(own)) < len(own) / 50


def text_of(reading: dict) -> str:
    return "\n".join(b["text"] for b in reading["blocks"])


def doubt(blocks: list[dict], other: str) -> list[dict]:
    """A number only one of the two saw is marked: a wrong digit is the worst mistake here."""
    known = numbers(other)
    return [{**b, "unsure": True} if any(n not in known for n in numbers(b["text"])) else b for b in blocks]


def good_alone(main: dict, own: str) -> bool:
    """The page's own text confirms the main reader, so the second one isn't needed."""
    text = text_of(main)
    return not main["cut"] and usable(own) and seen(own, text) >= 0.9 and seen(text, own) >= 0.6


def choose(main: dict, second: dict, own: str) -> list[dict] | None:
    """The blocks to keep. None: nobody could read the page."""
    a, b = text_of(main), text_of(second)
    main_ok = bool(a) and not main["cut"]
    # Hidden text that holds far less than the page shows is a stamp on a scan, not the page.
    if usable(own) and max(seen(a, own), seen(b, own)) >= 0.6:
        score, best = max(((seen(own, a) if main_ok else 0, 1), main), ((seen(own, b), 0), second), key=lambda x: x[0])
        if score[0] >= 0.75:
            return doubt(best["blocks"], own)
        if not (main_ok and agree(a, b) >= 0.8):
            return [{"kind": "text", "text": p, "unsure": True} for p in re.split(r"(?:\r?\n){2,}", own) if p.strip()]
    if main_ok and agree(a, b) >= 0.8:
        return doubt(main["blocks"], b)
    if b:
        return doubt(second["blocks"], a)
    if a:
        return [{**x, "unsure": True} for x in main["blocks"]]
    # A photo with no words on it was read: there is just nothing to say.
    return [] if main["figures"] and not main["cut"] else None
