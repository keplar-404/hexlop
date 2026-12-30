"""The rules that decide what to believe, with made-up answers of the two models."""

import io
import json

from PIL import Image

from reader.markup import to_text
from reader.parse import from_main
from reader.reading import read_pages

LONG = "The company sold many units in the northern region during the whole year and paid all invoices on time before the board met again in Berlin. "


def picture() -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (1000, 1000), "white").save(out, "JPEG")
    return out.getvalue()


def main_says(*elements, cut=False):
    return json.dumps([{"bbox": [0, 0, 500, 100], "category": c, "text": t} for c, t in elements]), cut


def second_says(*elements):
    return {
        "width": 200,
        "height": 100,
        "parsing_res_list": [{"block_label": c, "block_content": t, "block_bbox": [0, 0, 100, 50]} for c, t in elements],
    }


def run(main, second=None, text="", asked=None):
    page = {"image": picture(), "text": text, "blank": False}

    def ask(pictures):
        if asked is not None:
            asked.append(len(pictures))
        return [second] * len(pictures)

    return read_pages([page], 7, lambda p: [main] * len(p), ask)


def test_the_files_own_text_confirms_and_the_second_model_is_not_paid():
    asked = []
    out = run(main_says(("title", "<h1>Sales</h1>"), ("text", f"<p>{LONG}</p>")), text="Sales " + LONG, asked=asked)
    assert asked == [] and out["gaps"] == []
    assert out["blocks"][0] == {"page": 7, "kind": "title", "text": "# Sales", "box": [0, 0, 500, 100]}


def test_scan_wrong_digit_is_marked():
    out = run(main_says(("text", LONG), ("text", "Total 1,284")), second_says(("text", LONG), ("text", "Total 1,204")))
    assert [b.get("unsure", False) for b in out["blocks"]] == [False, True]


def test_broken_off_answer_goes_to_the_second_model():
    out = run(main_says(("text", "Tot"), cut=True), second_says(("text", LONG)))
    assert out["blocks"][0]["text"] == LONG.strip() and out["blocks"][0]["box"] == [0, 0, 500, 500]


def test_both_wrong_the_files_own_text_wins():
    out = run(main_says(("text", LONG[:40])), second_says(("text", LONG[:50])), text=LONG + "Total 99 for berlin plant repairs")
    assert "Total 99" in out["blocks"][0]["text"] and out["blocks"][0]["unsure"]


def test_broken_hidden_text_loses_against_two_models_that_agree():
    hidden = "Wkh frpsdqb vrog pdqb xqlwv lq wkh qruwkhuq uhjlrq gxulqj wkh zkroh bhdu dqg sdlg doo lqyrlfhv rq wlph"
    out = run(main_says(("text", LONG)), second_says(("text", LONG)), text=hidden)
    assert out["blocks"][0]["text"] == LONG.strip() and "unsure" not in out["blocks"][0]


def test_unreadable_is_a_gap_but_a_photo_without_words_is_not():
    assert run(("", True), None) == {"blocks": [], "gaps": [7]}
    assert run(main_says(("figure", "")), second_says())["gaps"] == []
    page = {"image": b"", "text": "", "blank": False}
    assert read_pages([page], 3, None, None)["gaps"] == [3]


def test_chart_values_come_from_the_second_model_and_are_never_sure():
    chart = second_says(("chart", "<table><tr><td>2024</td><td>12</td></tr></table>"))
    out = run(main_says(("text", LONG), ("figure", "")), chart, text=LONG)
    assert out["blocks"][-1] == {
        "page": 7,
        "kind": "table",
        "text": "| 2024 | 12 |\n| --- | --- |",
        "box": [0, 0, 500, 100],
        "unsure": True,
    }


def test_repeated_page_header_is_kept_once():
    pages = [{"image": picture(), "text": LONG, "blank": False}] * 3
    says = main_says(("header", "Acme Ltd - page 1"), ("text", LONG))
    out = read_pages(pages, 1, lambda p: [says] * len(p), None)
    assert [b["text"][:4] for b in out["blocks"]] == ["Acme", "The ", "The ", "The "]


def test_merged_cells_struck_words_and_half_an_answer():
    kind, text = to_text("<table><tr><td rowspan=2>A</td><td>1</td></tr><tr><td>2</td></tr></table>")
    assert (kind, text) == ("table", "| A | 1 |\n| --- | --- |\n| A | 2 |")
    assert to_text("<p>Pay <del>10</del> 20</p>") == ("text", "Pay ~~10~~ 20")
    assert to_text("a < b and 5 > 3") == ("text", "a < b and 5 > 3")
    half = '```json\n[{"bbox":[0,0,9,9],"category":"text","text":"one"},{"bbox":[0,'
    assert [b["text"] for b in from_main(half, True)["blocks"]] == ["one"]
