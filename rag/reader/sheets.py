"""Excel, OpenDocument and CSV tables: each table with its sheet and place, so an answer can say where."""

import csv
import io
from datetime import date, datetime, time, timedelta

from python_calamine import CalamineWorkbook

from .markup import to_table

# A bigger sheet is data, not reading matter: its columns are described and its first rows kept.
MAX_ROWS = 5_000
KEPT = 200


def say(v) -> str:
    if v is None or v == "":
        return ""
    if isinstance(v, bool):
        return "TRUE" if v else "FALSE"
    if isinstance(v, float):
        return str(int(v)) if v.is_integer() and abs(v) < 1e15 else f"{v:.12g}"
    if isinstance(v, datetime):
        return v.date().isoformat() if v.time() == time() else v.isoformat(" ")
    if isinstance(v, (date, time, timedelta)):
        return str(v)
    return str(v).strip()


def column(i: int) -> str:
    name = ""
    while i >= 0:
        name, i = chr(65 + i % 26) + name, i // 26 - 1
    return name


def about(name: str, cells: list[str]) -> str:
    full = [c for c in cells if c]
    numbers = []
    for c in full:
        try:
            numbers.append(float(c.replace(",", "")))
        except ValueError:
            break
    if full and len(numbers) == len(full):
        return f"- {name}: {len(full)} numbers, lowest {say(min(numbers))}, highest {say(max(numbers))}, sum {say(sum(numbers))}"
    kinds = list(dict.fromkeys(full))
    return f"- {name}: {len(full)} filled, {len(kinds)} different, like {', '.join(k[:60] for k in kinds[:5])}"


def table(sheet: str, rows: list[list[str]], top: int, page: int) -> list[dict]:
    used = [x for x in range(max(map(len, rows))) if any(x < len(r) and r[x] for r in rows)]
    left, right = used[0], used[-1]
    body = [[r[x] if x < len(r) else "" for x in range(left, right + 1)] for r in rows]
    place = f"{column(left)}{top + 1}:{column(right)}{top + len(rows)}"
    title = f'Sheet "{sheet}", {place}' if sheet else f"Rows {top + 1} to {top + len(rows)}"
    out = [{"page": page, "kind": "title", "text": f"# {title}"}]
    if len(body) > MAX_ROWS:
        names = [n or column(left + i) for i, n in enumerate(body[0])]
        lines = [about(n, [r[i] for r in body[1:]]) for i, n in enumerate(names)]
        note = f"This table has {len(body) - 1} rows. Only its first {KEPT} are searchable; the rest is summed up here."
        out.append({"page": page, "kind": "text", "text": "\n".join([note, *lines])})
        body = body[: KEPT + 1]
    # The row's number in the sheet goes with it: long tables are cut into parts later.
    numbered = [["Row", *body[0]]] + [[str(top + i + 1), *r] for i, r in enumerate(body) if i]
    out.append({"page": page, "kind": "table", "text": to_table(numbered)})
    return out


def split(sheet: str, rows: list[list[str]], page: int) -> list[dict]:
    """An empty row ends a table: sheets often hold several."""
    out: list[dict] = []
    part: list[list[str]] = []
    for y, row in enumerate([*rows, []]):
        if any(row):
            part.append(row)
        elif part:
            out += table(sheet, part, y - len(part), page)
            part = []
    return out


def workbook(data: bytes) -> list[dict]:
    book = CalamineWorkbook.from_filelike(io.BytesIO(data))
    out: list[dict] = []
    for page, name in enumerate(book.sheet_names, 1):
        rows = book.get_sheet_by_name(name, load_merged_cells=False).to_python(skip_empty_area=False)
        out += split(name, [[say(v) for v in r] for r in rows], page)
    return out


def csv_table(text: str) -> list[dict]:
    csv.field_size_limit(10_000_000)
    head = text[:20_000]
    try:
        by = csv.Sniffer().sniff(head, ",;\t|").delimiter
    except csv.Error:
        by = max(",;\t|", key=head.count)
    return split("", [[c.strip() for c in r] for r in csv.reader(io.StringIO(text), delimiter=by)], 1)
