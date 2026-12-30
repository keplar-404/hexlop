"""The second reader: for pages the main one could not do, or that nothing else confirms."""

import modal

from .base import MINUTE, WEIGHTS, app, second_image


@app.cls(
    image=second_image,
    gpu=["L4", "A10"],
    volumes=WEIGHTS,
    max_containers=2,
    scaledown_window=MINUTE,
    timeout=20 * MINUTE,
    startup_timeout=15 * MINUTE,
)
class SecondReader:
    """Better on crooked, folded and photographed pages; also reads charts and stamps."""

    @modal.enter()
    def start(self):
        from paddleocr import PaddleOCRVL

        self.model = PaddleOCRVL(
            pipeline_version="v1.8", use_layout_deform=True, use_chart_recognition=True, use_seal_recognition=True
        )

    @modal.method()
    def read(self, pictures: list[bytes]) -> list[dict | None]:
        import tempfile
        from pathlib import Path

        out: list[dict | None] = []
        with tempfile.TemporaryDirectory() as folder:
            for i, picture in enumerate(pictures):
                path = Path(folder, f"{i}.jpg")
                path.write_bytes(picture)
                try:
                    # Its own `json` holds only plain values, so no Paddle type has to travel.
                    out.append(next(iter(self.model.predict(str(path)))).json["res"])
                except Exception as e:  # noqa: BLE001 - one page it can't take must not stop the others
                    print("second reader failed:", type(e).__name__, e)
                    out.append(None)
        return out
