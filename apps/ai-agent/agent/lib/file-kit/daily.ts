// The everyday jobs on pictures, PDFs, sound and video.
export const DAILY_JOBS = String.raw`
def ffmpeg(p, target, *args, before=()):
    # Only this file: a crafted playlist can't make ffmpeg open other files or addresses.
    run("ffmpeg", "-nostdin", "-v", "error", "-y", "-protocol_whitelist", "file", *before, "-i", p, *args, target, timeout=540)

def as_pdf(p):
    kind = ext(p)
    if kind == "pdf":
        return p
    if kind in IMAGES:
        made = Path("/tmp", "hexlop-" + secrets.token_hex(4) + ".pdf")
        im = open_image(p)
        flat = Image.new("RGB", im.size, "white")
        im = im.convert("RGBA")
        flat.paste(im, mask=im.getchannel("A"))
        flat.save(made, "PDF", resolution=max(72, max(im.size) / 11))
        return str(made)
    if kind in OFFICE:
        return str(office(p, "pdf"))
    raise Bad("." + kind + " can't become a PDF.")

SOUND = {"mp3", "wav", "m4a", "aac", "ogg", "flac", "weba"}

def convert(job):
    p = source(job["path"])
    kind, to = ext(p), job["to"]
    stem = Path(p).stem
    if kind == to:
        raise Bad("It is already " + to + ".")
    if kind in MEDIA and to in MEDIA | {"gif"}:
        args = {"mp4": ("-pix_fmt", "yuv420p", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-movflags", "+faststart"),
                "gif": ("-vf", "fps=10,scale='min(480,iw)':-1", "-t", "20")}.get(to, ())
        if to in SOUND and "audio" not in run("ffprobe", "-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", p):
            raise Bad("There is no sound in it.")
        return ffmpeg(p, out(stem, to), *args)
    if to == "pdf":
        shutil.copyfile(as_pdf(p), out(stem, "pdf"))
    elif kind == "pdf" and to in ("png", "jpg"):
        reader(p, job.get("password"))
        room = Path("/tmp/hexlop-pages-" + secrets.token_hex(4))
        room.mkdir()
        lock = ["-upw", job["password"]] if job.get("password") else []
        run("pdftoppm", "-jpeg" if to == "jpg" else "-png", "-scale-to", 2200, "-l", MAX_OUT, *lock, p, room / "page")
        for made in sorted(room.iterdir()):
            shutil.move(made, out(stem + "-" + made.stem, to))
        shutil.rmtree(room)
        if len(reader(p, job.get("password")).pages) > MAX_OUT:
            notes.append("Only the first %d pages." % MAX_OUT)
    elif kind == "pdf" and to == "txt":
        text = run("pdftotext", "-layout", p, "-")
        if not text.strip():
            raise Bad("The PDF has no text, only pictures of it (a scan). Read it with view_file.")
        out(stem, "txt").write_text(text)
    elif kind in IMAGES and to in SAVE:
        save_image(open_image(p), out(stem, to))
    elif kind in ("svg", "emf", "wmf") and to in SAVE:
        save_image(open_image(office(p, "png")), out(stem, to))
    elif (kind == "pdf" and to == "docx") or (kind in OFFICE and to in OFFICE):
        if kind == "pdf":
            reader(p)
        shutil.move(office(p, to), out(stem, to))
        if kind == "pdf":
            notes.append("The layout of a PDF only partly survives in Word.")
    else:
        raise Bad("." + kind + " can't become " + to + ".")

def compress(job):
    p = source(job["path"])
    kind, stem = ext(p), Path(p).stem + "-small"
    if kind == "pdf":
        reader(p)
        made = out(stem, "pdf")
        run("gs", "-q", "-dSAFER", "-dBATCH", "-dNOPAUSE", "-sDEVICE=pdfwrite", "-dPDFSETTINGS=/ebook", "-sOutputFile=" + str(made), p)
    elif kind in IMAGES:
        im = open_image(p)
        im.thumbnail((2560, 2560)) if max(im.size) < 8000 else None
        kind = kind if kind in ("jpg", "jpeg", "webp", "avif", "png") else "jpg"
        made = out(stem, kind)
        if kind == "png":
            im.convert("RGBA").quantize(256, method=Image.Quantize.FASTOCTREE).save(made, "PNG", optimize=True)
        else:
            save_image(im, made, quality=job.get("quality") or 70)
    elif kind in ("mp4", "mov", "webm", "mkv", "avi"):
        made = out(stem, "mp4")
        ffmpeg(p, made, "-vf", "scale='trunc(min(1280,iw)/2)*2':-2", "-crf", "28", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-b:a", "96k")
    elif kind in MEDIA:
        made = out(stem, "mp3")
        ffmpeg(p, made, "-b:a", "96k")
    else:
        raise Bad("Only pictures, PDF, sound and video can be made smaller.")
    before, after = os.path.getsize(p), made.stat().st_size
    if after >= before:
        made.unlink()
        raise Bad("It is already as small as it gets.")
    return {"info": "From %.1f MB to %.1f MB." % (before / MB, after / MB)}

def resize(job):
    p = source(job["path"])
    im = open_image(p)
    w, h = job.get("width"), job.get("height")
    if not w and not h:
        raise Bad("Give a width or a height.")
    w, h = w or max(1, round(im.width * h / im.height)), h or max(1, round(im.height * w / im.width))
    if w * h > 50_000_000:
        raise Bad("The most is 50 megapixels.")
    im = im.convert("RGBA" if "A" in im.getbands() or im.mode == "P" else "RGB").resize((w, h), Image.Resampling.LANCZOS)
    save_image(im, out("%s-%dx%d" % (Path(p).stem, w, h), ext(p) if ext(p) in SAVE else "jpg"))

def clean_copy(job):
    p = source(job["path"])
    if ext(p) in IMAGES:
        save_image(open_image(p), out(Path(p).stem + "-clean", ext(p) if ext(p) in SAVE else "jpg"))
    elif ext(p) == "pdf":
        from pypdf import PdfWriter
        w = PdfWriter()
        w.append(reader(p), import_outline=False)
        w.metadata = None
        w.xmp_metadata = None
        w.write(out(Path(p).stem + "-clean", "pdf"))
    elif ext(p) in MEDIA:
        ffmpeg(p, out(Path(p).stem + "-clean", ext(p)), "-map_metadata", "-1", "-c", "copy")
    else:
        raise Bad("Only pictures, PDF, sound and video can be cleaned.")

OPS.update(convert=convert, compress=compress, resize=resize, clean=clean_copy)
`;
