// Takes pictures and files out of a PDF or Office file, and cuts the parts a vision model found.
export const EXTRACT = String.raw`
seen = set()

def keep(stem, kind, data):
    mark = hashlib.sha256(data).digest()
    if mark in seen:
        return
    if len(seen) >= MAX_OUT:
        raise StopIteration
    if kind in IMAGES:
        import io
        try:
            w, h = Image.open(io.BytesIO(data)).size
        except Exception:
            return
        # Lines, dots and shadows, not pictures.
        if min(w, h) < 24:
            return
    seen.add(mark)
    out(stem, kind).write_bytes(data)

def from_pdf(p, password):
    import io
    for n, page in enumerate(reader(p, password).pages, 1):
        try:
            names = list(page.images.keys())
        except Exception:
            continue
        for i, name in enumerate(names, 1):
            try:
                im = page.images[name]
                kind = ext(im.name)
                if kind not in ("jpg", "png"):
                    b = io.BytesIO()
                    im.image.save(b, "PNG")
                    keep("page-%d-image-%d" % (n, i), "png", b.getvalue())
                else:
                    keep("page-%d-image-%d" % (n, i), kind, im.data)
            except StopIteration:
                raise
            except Exception:
                notes.append("One picture on page %d can't be read." % n)

INSIDE = IMAGES | MEDIA | {"emf", "wmf", "svg", "pdf", "docx", "xlsx", "pptx"}

def members(p):
    try:
        z = zipfile.ZipFile(p)
    except zipfile.BadZipFile:
        raise Bad("The file is damaged, or locked with a password.")
    total = 0
    for m in z.infolist():
        if m.is_dir():
            continue
        if m.flag_bits & 1:
            raise Bad("The file is locked with a password.")
        # The sizes a zip states can lie: count what really comes out.
        data = z.open(m).read(min(MAX_FILE, MAX_TOTAL - total) + 1)
        total += len(data)
        if len(data) > MAX_FILE or total > MAX_TOTAL:
            raise Bad("It unpacks to more than 300 MB. That looks like a zip bomb.")
        yield m.filename, data

def from_zip(p):
    for name, data in members(p):
        kind = ext(name)
        if kind not in INSIDE or "thumbnail" in name.lower():
            continue
        if kind in ("emf", "wmf", "svg"):
            tmp = Path("/tmp", "hexlop-" + secrets.token_hex(4) + "." + kind)
            tmp.write_bytes(data)
            try:
                made = office(tmp, "png")
                keep(Path(name).stem, "png", made.read_bytes())
            except Bad:
                notes.append(Path(name).name + " can't be drawn.")
            finally:
                tmp.unlink(missing_ok=True)
        else:
            keep(Path(name).stem, "jpg" if kind == "jpeg" else kind, data)

def extract(job):
    p = source(job["path"])
    kind = ext(p)
    if kind in ("doc", "xls", "ppt", "rtf"):
        p = str(office(p, {"xls": "xlsx", "ppt": "pptx"}.get(kind, "docx")))
    try:
        if kind == "pdf":
            from_pdf(p, job.get("password"))
        elif kind in OFFICE - {"csv", "txt", "svg", "emf", "wmf"} or kind == "epub":
            from_zip(p)
        else:
            raise Bad("For this file, say what to look for in find.")
    except StopIteration:
        notes.append("Only the first %d are kept." % MAX_OUT)
    if not seen:
        raise Bad("No pictures or files are stored inside. A chart or drawing is not stored as a picture: call again with find.")

# Every page as a picture: big ones to cut from, small ones for the vision model.
def pages(job):
    p = source(job["path"])
    kind = ext(p)
    room = Path("/tmp/hexlop-pages-" + secrets.token_hex(4))
    room.mkdir()
    if kind in OFFICE:
        p = str(office(p, "png" if kind in ("svg", "emf", "wmf") else "pdf"))
        kind = ext(p)
    if kind == "pdf":
        count = len(reader(p, job.get("password")).pages)
        lock = ["-upw", job["password"]] if job.get("password") else []
        run("pdftoppm", "-png", "-scale-to", 2600, "-l", job["max"], *lock, p, room / "big")
        if count > job["max"]:
            notes.append("Only the first %d of %d pages were searched." % (job["max"], count))
    elif kind in IMAGES:
        open_image(p).save(room / "big-1.png")
    else:
        raise Bad("Pictures can only be found in images, PDF and Office files.")
    made = []
    for big in sorted(room.glob("big-*.png")):
        im = open_image(big).convert("RGB")
        im.thumbnail((1600, 1600))
        small = big.with_name(big.name.replace("big", "small")).with_suffix(".jpg")
        im.save(small, quality=85)
        made.append({"big": str(big), "small": str(small)})
    return {"pages": made}

def crop(job):
    try:
        for c in job["cuts"]:
            im = open_image(source(c["from"]))
            top, left, bottom, right = c["box"]
            w, h = im.size
            box = (int(left * w / 1000), int(top * h / 1000), -int(-right * w // 1000), -int(-bottom * h // 1000))
            save_image(im.crop(box), out(c["name"], "png"))
    finally:
        for room in {os.path.dirname(c["from"]) for c in job["cuts"]}:
            if room.startswith("/tmp/hexlop-pages-"):
                shutil.rmtree(room, ignore_errors=True)

OPS.update(extract=extract, pages=pages, crop=crop)
`;
