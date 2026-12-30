"""Pages as pictures for the reader models, with the text the file itself holds to check them against."""

import io

import pypdfium2 as pdfium
from PIL import Image, ImageOps, UnidentifiedImageError
from pillow_heif import register_heif_opener

register_heif_opener()
Image.MAX_IMAGE_PIXELS = 150_000_000
# Sharp enough for small print; the models take at most 4096 on a side.
DPI = 200
LONGEST = 4096
SHOWN_BY_BROWSERS = {"PNG", "JPEG", "WEBP", "GIF", "AVIF", "MPO"}


def open_image(data: bytes) -> Image.Image | None:
    try:
        return Image.open(io.BytesIO(data))
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        return None


def picture_pdf(picture: Image.Image) -> bytes | None:
    """A photo from a phone or a fax of many pages, as a PDF a browser can show. None: it can already."""
    if picture.format in SHOWN_BY_BROWSERS:
        return None
    pages = []
    for i in range(getattr(picture, "n_frames", 1)):
        picture.seek(i)
        pages.append(fit(picture))
    out = io.BytesIO()
    pages[0].save(out, "PDF", save_all=True, append_images=pages[1:], resolution=DPI)
    return out.getvalue()


def fit(picture: Image.Image) -> Image.Image:
    # As the phone held it, on white where it is see-through.
    turned = ImageOps.exif_transpose(picture).convert("RGBA")
    white = Image.new("RGBA", turned.size, "white")
    flat = Image.alpha_composite(white, turned).convert("RGB")
    flat.thumbnail((LONGEST, LONGEST))
    return flat


def is_blank(picture: Image.Image) -> bool:
    small = picture.convert("L").resize((200, 200), Image.Resampling.BOX)
    low, high = small.getextrema()
    return high - low < 8


def finish(picture: Image.Image, text: str) -> dict:
    out = io.BytesIO()
    picture.save(out, "JPEG", quality=92)
    return {"image": out.getvalue(), "text": text, "blank": is_blank(picture) and not text.strip()}


def render(data: bytes, start: int, count: int) -> list[dict]:
    """Pages `start` (from 1) on. A page that can't be drawn has an empty picture."""
    if b"%PDF-" not in data[:1024]:
        picture = open_image(data)
        return [finish(fit(picture), "")] if picture else []
    doc = pdfium.PdfDocument(data)
    # Without it the answers typed into a form are missing from the picture.
    doc.init_forms()
    out = []
    for i in range(start - 1, min(start - 1 + count, len(doc))):
        try:
            page = doc[i]
            scale = min(DPI / 72, LONGEST / max(page.get_size()))
            picture = page.render(scale=scale).to_pil().convert("RGB")
            out.append(finish(picture, page.get_textpage().get_text_bounded()))
        except (pdfium.PdfiumError, MemoryError, ValueError):
            out.append({"image": b"", "text": "", "blank": False})
    return out
