// The everyday jobs on PDFs, zips and QR codes, and the start of every run.
export const PAPERS = String.raw`
def written(w, stem):
    w.write(out(stem, "pdf"))

def merge(job):
    from pypdf import PdfWriter
    w = PdfWriter()
    for path in job["paths"]:
        w.append(reader(as_pdf(source(path))), import_outline=False)
        if len(w.pages) > 2000:
            raise Bad("Over 2,000 pages together.")
    written(w, "merged")
    return {"info": "%d pages." % len(w.pages)}

def rotate(job):
    p = source(job["path"])
    by = job.get("degrees") or 90
    if ext(p) == "pdf":
        from pypdf import PdfWriter
        w = PdfWriter()
        w.append(reader(p, job.get("password")), import_outline=False)
        for page in w.pages:
            page.rotate(by)
        return written(w, Path(p).stem + "-turned")
    save_image(open_image(p).rotate(-by, expand=True), out(Path(p).stem + "-turned", ext(p) if ext(p) in SAVE else "jpg"))

def protect(job):
    from pypdf import PdfWriter
    if not job.get("password"):
        raise Bad("Give the password to lock it with.")
    p = source(job["path"])
    w = PdfWriter()
    w.append(reader(as_pdf(p)), import_outline=False)
    w.encrypt(job["password"], algorithm="AES-256")
    written(w, Path(p).stem + "-locked")

def unlock(job):
    from pypdf import PdfWriter
    p = source(job["path"])
    if ext(p) != "pdf":
        raise Bad("Only a PDF can be unlocked.")
    w = PdfWriter()
    w.append(reader(p, job.get("password")), import_outline=False)
    written(w, Path(p).stem + "-unlocked")

def zip_files(job):
    made = out("files", "zip")
    used = set()
    with zipfile.ZipFile(made, "w", zipfile.ZIP_DEFLATED) as z:
        for path in job["paths"]:
            p = source(path)
            name, n = Path(p).name, 1
            while name in used:
                n += 1
                name = "%s-%d%s" % (Path(p).stem, n, Path(p).suffix)
            used.add(name)
            z.write(p, name)
            if made.stat().st_size > MAX_FILE:
                raise Bad("The zip would be over 100 MB.")

# Written under a new plain name in one folder: a path like ../../x inside the zip leads nowhere.
def unzip(job):
    p = source(job["path"])
    if ext(p) != "zip":
        raise Bad("Only a .zip can be unpacked.")
    n = 0
    for name, data in members(p):
        if "__MACOSX" in name or not data:
            continue
        n += 1
        if n > MAX_OUT:
            notes.append("Only the first %d files." % MAX_OUT)
            break
        out(Path(name).stem, clean(ext(name) or "bin")).write_bytes(data)
    if not n:
        raise Bad("The zip is empty.")

def qr(job):
    import segno
    if not job.get("text"):
        raise Bad("Give the text or link for the QR code.")
    try:
        segno.make(job["text"], error="m", micro=False).save(str(out("qr-code", "png")), scale=12, border=4)
    except segno.DataOverflowError:
        raise Bad("That is too much text for a QR code.")

def trim(job):
    p = source(job["path"])
    if ext(p) not in MEDIA:
        raise Bad("Only sound and video can be trimmed.")
    start, seconds = job.get("start") or 0, job.get("seconds") or 30
    made = out(Path(p).stem + "-cut", ext(p))
    ffmpeg(p, made, "-t", seconds, before=("-ss", start))
    if made.stat().st_size < 1000:
        raise Bad("There is nothing at that time.")

OPS.update(merge=merge, rotate=rotate, protect=protect, unlock=unlock, zip=zip_files, unzip=unzip, qr=qr, trim=trim)

def main():
    job = json.load(sys.stdin)
    try:
        more = OPS[job["op"]](job) or {}
        more["files"] = [str(p) for p in made_files if p.exists()]
    except Bad as e:
        more = {"error": str(e)}
    except (subprocess.TimeoutExpired, MemoryError):
        more = {"error": "This file is too much work for the computer. Try a smaller part of it."}
    except Exception as e:
        more = {"error": "The file couldn't be worked on: " + type(e).__name__ + ": " + str(e)[:200]}
    if "error" in more:
        shutil.rmtree(OUT, ignore_errors=True)
    # Copies of attached files, made only for this run.
    for d in job.get("inbox", []):
        if re.fullmatch(r"\.hexlop-in-[0-9a-f]{8}", d):
            shutil.rmtree(Path(HOME, d), ignore_errors=True)
    # What an earlier run left behind (a stopped job, a copy whose sibling failed, pages nobody cut from).
    mine = [Path("/tmp").glob("hexlop-" + k + "-*") for k in ("office", "profile", "pages")]
    for old in [p for found in [*mine, Path(HOME).glob(".hexlop-in-*")] for p in found]:
        try:
            if old.owner() == Path(HOME).name and old.stat().st_mtime < time.time() - 3600:
                shutil.rmtree(old, ignore_errors=True) if old.is_dir() else old.unlink()
        except (OSError, KeyError):
            pass
    if notes:
        more["notes"] = sorted(set(notes))[:10]
    print("\n" + json.dumps(more))

main()
`;
