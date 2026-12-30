"""Turns the HTML the readers write into the blocks the library keeps (packages/shared/src/library-split.ts)."""

import re
from html import unescape

import lxml.html

NEW_LINE = {"p", "div", "br", "li", "tr", "ul", "ol", "dt", "dd", "pre", "section", "article"}
HEADS = {"h1", "h2", "h3", "h4", "h5", "h6"}
SKIP = {"script", "style", "head", "template", "noscript"}
MAX_SPAN = 200


def tree(html: str):
    try:
        return lxml.html.fragment_fromstring(html, create_parent="div")
    except (lxml.etree.LxmlError, ValueError):
        return None


def words(node) -> str:
    out: list[str] = []

    def walk(n):
        if not isinstance(n.tag, str) or n.tag in SKIP:
            return
        if n.tag in NEW_LINE:
            out.append("\n")
        if n.tag == "li":
            out.append("- ")
        # Struck text in a contract is not the same as text.
        struck = n.tag in {"del", "s", "strike"}
        out.append("~~" if struck else "")
        out.append(n.text or "")
        for child in n:
            walk(child)
            out.append(child.tail or "")
        out.append("~~" if struck else "")
        if n.tag in NEW_LINE - {"br"}:
            out.append("\n")

    walk(node)
    text = re.sub(r"[^\S\n]+", " ", "".join(out))
    return re.sub(r" ?\n[ \n]*", "\n", text).strip()


def to_rows(table) -> list[list[str]]:
    """Every cell in its place: a merged cell's words are repeated in all the places it covers."""
    grid: dict[tuple[int, int], str] = {}
    rows = list(table.iter("tr"))
    for y, row in enumerate(rows):
        x = 0
        for cell in row:
            if cell.tag not in {"td", "th"}:
                continue
            while (y, x) in grid:
                x += 1
            wide, high = (span(cell.get(k)) for k in ("colspan", "rowspan"))
            for dy in range(min(high, len(rows) - y)):
                for dx in range(wide):
                    grid[y + dy, x + dx] = words(cell)
            x += wide
    if not grid:
        return []
    width = max(x for _, x in grid) + 1
    return [[grid.get((y, x), "") for x in range(width)] for y in range(len(rows))]


def span(value: str | None) -> int:
    return min(max(int(value), 1), MAX_SPAN) if value and value.isdigit() else 1


def to_table(rows: list[list[str]]) -> str:
    if not rows:
        return ""
    clean = [[re.sub(r"\s+", " ", c).strip().replace("|", "\\|") for c in r] for r in rows]
    line = lambda cells: f"| {' | '.join(cells)} |"
    return "\n".join([line(clean[0]), line(["---"] * len(clean[0])), *map(line, clean[1:])])


def to_text(html: str) -> tuple[str, str]:
    """The kind ("table" or "text") and the markdown of one element a reader found."""
    if not re.search(r"</?[a-zA-Z][^>]*>", html):
        return "text", unescape(html).strip()
    node = tree(html)
    if node is None:
        return "text", unescape(re.sub(r"<[^>]+>", " ", html)).strip()
    tables = [t for t in node.iter("table")]
    if len(tables) == 1:
        return "table", to_table(to_rows(tables[0]))
    return "text", words(node)


def page_blocks(html: str) -> list[dict]:
    """A whole web page (or the body of an email): headings, tables and the text between them."""
    node = tree(html)
    if node is None:
        return []
    out: list[dict] = []
    add = lambda kind, text: text and out.append({"kind": kind, "text": text})

    def walk(n):
        for child in n:
            tag = child.tag if isinstance(child.tag, str) else None
            if tag in SKIP or tag is None:
                pass
            elif tag in HEADS:
                add("title", f"{'#' * int(tag[1])} {words(child)}")
            elif tag == "table" and not child.xpath(".//table"):
                add("table", to_table(to_rows(child)))
            elif child.xpath(".//table|.//h1|.//h2|.//h3|.//h4|.//h5|.//h6"):
                add("text", (child.text or "").strip())
                walk(child)
            else:
                add("text", words(child))
            add("text", (child.tail or "").strip())

    add("text", (node.text or "").strip())
    walk(node)
    return out
