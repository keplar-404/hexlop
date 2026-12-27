// Cuts a long picture or PDF into parts a model can read, or the exact parts the user names.
export const SPLIT = String.raw`
def spans(size, piece, overlap):
    at = 0
    while True:
        yield at, min(size, at + piece)
        if at + piece >= size:
            return
        at += piece - overlap

def grid(im, job):
    w, h = im.size
    if job.get("rows") or job.get("columns"):
        rows, cols = job.get("rows") or 1, job.get("columns") or 1
        if rows > h or cols > w:
            raise Bad("The picture is smaller than that many parts.")
        return [(c * w // cols, r * h // rows, (c + 1) * w // cols, (r + 1) * h // rows) for r in range(rows) for c in range(cols)]
    # Parts overlap a little, so a line of text cut by one is whole in the next.
    if h >= w:
        piece = max(1, job.get("pieceSize") or int(w * 1.3))
        return [(0, a, w, b) for a, b in spans(h, piece, piece // 20)]
    piece = max(1, job.get("pieceSize") or int(h * 1.3))
    return [(a, 0, b, h) for a, b in spans(w, piece, piece // 20)]

def split_image(p, job):
    im = open_image(p)
    w, h = im.size
    boxes = [tuple(b) for b in job["boxes"]] if job.get("boxes") else grid(im, job)
    if len(boxes) > MAX_OUT:
        raise Bad("That makes %d parts; %d is the most. Use bigger parts." % (len(boxes), MAX_OUT))
    kind = ext(p) if ext(p) in ("jpg", "jpeg", "webp") else "png"
    for n, (l, t, r, b) in enumerate(boxes, 1):
        l, t, r, b = max(0, l), max(0, t), min(w, r), min(h, b)
        if r <= l or b <= t:
            raise Bad("Box %d is outside the picture, which is %d x %d." % (n, w, h))
        save_image(im.crop((l, t, r, b)), out("%s-part-%02d" % (Path(p).stem, n), kind))
    return {"info": "The picture is %d x %d." % (w, h)}

def ranges(text, count):
    made = []
    for part in text.replace(" ", "").split(","):
        m = re.fullmatch(r"(\d{1,6})(?:-(\d{1,6})?)?", part)
        if not m:
            raise Bad("Write pages like 1-3,7,10-.")
        a = int(m[1])
        b = int(m[2]) if m[2] else (count if "-" in part else a)
        if not 1 <= a <= b <= count:
            raise Bad("The PDF has pages 1 to %d." % count)
        made.append((a, b))
    return made

def split_pdf(p, job):
    from pypdf import PdfWriter
    r = reader(p, job.get("password"))
    count = len(r.pages)
    every = job.get("every") or 10
    parts = ranges(job["pages"], count) if job.get("pages") else [(a, min(count, a + every - 1)) for a in range(1, count + 1, every)]
    if len(parts) > MAX_OUT:
        raise Bad("That makes %d parts; %d is the most. Put more pages in each." % (len(parts), MAX_OUT))
    for a, b in parts:
        w = PdfWriter()
        w.append(r, pages=(a - 1, b), import_outline=False)
        w.write(out("%s-pages-%d-%d" % (Path(p).stem, a, b), "pdf"))
    return {"info": "The PDF has %d pages." % count}

def split(job):
    p = source(job["path"])
    kind = ext(p)
    if kind in OFFICE:
        p = str(office(p, "png" if kind in ("svg", "emf", "wmf") else "pdf"))
    if ext(p) == "pdf":
        return split_pdf(p, job)
    if ext(p) in IMAGES:
        return split_image(p, job)
    raise Bad("Only pictures, PDF and Office files can be split.")

OPS["split"] = split
`;
