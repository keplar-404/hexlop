#!/usr/bin/env python3
"""Recall post vs the FDA notice: names the post adds that the notice does not.

    python3 scripts/check_recall.py post.txt --feed fda-recalls.xml --link <FDA notice URL>
    python3 scripts/check_recall.py post.txt --notice notice.txt   # the notice text you pasted

A recall post may name only the company, brand and product the FDA notice
names (references/compliance.md, RECALL-SPECULATION). This lists every
capitalized name or trademark in the post that does not appear in the notice
(title + summary, or the pasted text), the profile, or a short list of
ordinary words. It also checks the post links the notice. Exit 0 clean,
2 when a name or the link needs a human look. Heuristic, deliberately
over-eager: a flagged word that is fine (a street, a staff name) is waved
through by the owner; an unrelated brand never is.
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from lib import memory  # noqa: E402
from lib.feeds import fda_recalls  # noqa: E402

COMMON = {
    "a", "an", "the", "if", "fda", "u.s", "us", "recall", "recalls", "recalled", "notice", "food", "drug",
    "administration", "and", "or", "of", "for", "to", "in", "on", "at", "by", "from", "with", "your", "our",
    "we", "you", "it", "this", "that", "these", "those", "check", "stop", "call", "pet", "pets", "dog", "dogs",
    "cat", "cats", "lot", "lots", "source", "full", "please", "do", "don't", "not", "no", "yes", "general",
    "worried", "if", "when", "what", "why", "how", "here", "there", "today", "update", "important", "alert",
    "salmonella", "listeria", "vitamin", "thiamine", "national", "weather", "service", "veterinarian", "vet",
    "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "january", "february",
    "march", "april", "may", "june", "july", "august", "september", "october", "november", "december",
    "keep", "wash", "throw", "return", "read", "see", "more", "info", "questions", "best", "buy", "date",
    "affected", "product", "products", "brand", "brands", "company", "voluntary", "voluntarily", "issues",
    "from the notice", "fda notice", "switch", "avoid", "toss", "bring", "watch", "look", "ask", "book",
    "share", "signs", "heavy", "never", "always", "also", "dr", "dr.", "thanks", "thank", "note", "find", "is", "are", "was", "be", "has", "have", "they", "he", "she", "him", "her",
}
NAME = re.compile(r"(?-i:[A-Z][\w'’&.-]*(?:[ \t]+(?:&[ \t]+)?[A-Z][\w'’&.-]*)*)|\b\w+[®™]")


def names(text: str) -> list[str]:
    out = []
    for m in NAME.finditer(text):
        n = m.group(0).strip(" .,:;!?'\"").replace("’", "'")
        if n and n.lower() not in COMMON:
            out.append(n)
    return out


def unnamed(post: str, notice: str, profile: dict | None = None) -> list[str]:
    hay = (notice + " " + " ".join(str(v) for v in (profile or {}).values())).lower().replace("’", "'")
    missing = []
    for n in names(post):
        words = [w for w in re.findall(r"[\w'&]+", n.lower()) if w not in COMMON]
        if words and not all(w in hay for w in words) and n not in missing:
            missing.append(n)
    return missing


def notice_from_feed(feed: Path, link: str) -> str:
    items = fda_recalls.parse(feed.read_bytes())
    key = link.replace("https://", "").replace("http://", "").rstrip("/")
    for it in items:
        if it["link"].replace("https://", "").replace("http://", "").rstrip("/") == key:
            return f"{it['title']} {it['summary']}"
    raise SystemExit(f"no item with link {link} in {feed}")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("post")
    ap.add_argument("--feed", type=Path)
    ap.add_argument("--link", default="")
    ap.add_argument("--notice", type=Path, help="the notice text, pasted into a file")
    ap.add_argument("--memory", type=Path)
    args = ap.parse_args()
    post = Path(args.post).read_text(encoding="utf-8")
    if args.notice:
        notice = args.notice.read_text(encoding="utf-8")
    elif args.feed and args.link:
        notice = notice_from_feed(args.feed, args.link)
    else:
        ap.error("give --notice, or --feed and --link")
    profile = memory.load_profile(args.memory) if args.memory else {}
    rc = 0
    extra = unnamed(post, notice, profile)
    if extra:
        print("Names in the post that the FDA notice does not contain: " + ", ".join(extra))
        print("Remove any brand or company the notice does not name (RECALL-SPECULATION).")
        rc = 2
    if "fda.gov/" not in post:
        print("No fda.gov link to the notice (RECALL-FDA-LINK).")
        rc = 2
    if rc == 0:
        print("Recall check: every name is in the notice; the notice is linked.")
    return rc


if __name__ == "__main__":
    raise SystemExit(main())
