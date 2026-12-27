// Runs on the user's computer, not on our servers: a harmful or huge file can only hurt that one box.
// Every limit here is about that box; what leaves it is checked again in files.ts.
export const BASE = String.raw`
import hashlib, json, os, re, resource, secrets, shutil, subprocess, sys, time, warnings, zipfile
from pathlib import Path

MB = 1024 * 1024
MAX_FILE, MAX_TOTAL, MAX_OUT = 100 * MB, 300 * MB, 50
resource.setrlimit(resource.RLIMIT_FSIZE, (500 * MB, 500 * MB))
from PIL import Image, ImageOps, UnidentifiedImageError
# A small picture file can unpack to gigabytes. 200 megapixels is a 1440 px wide page 139,000 px long.
Image.MAX_IMAGE_PIXELS = 200_000_000
warnings.simplefilter("error", Image.DecompressionBombWarning)
import pillow_heif
pillow_heif.register_heif_opener()

class Bad(Exception):
    pass

HOME = os.path.realpath(os.path.expanduser("~"))
IMAGES = {"jpg", "jpeg", "png", "webp", "gif", "bmp", "tif", "tiff", "avif", "heic", "heif", "ico"}
OFFICE = {"doc", "docx", "xls", "xlsx", "ppt", "pptx", "odt", "ods", "odp", "rtf", "csv", "txt", "svg", "emf", "wmf"}
MEDIA = {"mp4", "mov", "webm", "mkv", "avi", "mp3", "wav", "m4a", "aac", "ogg", "flac", "weba"}
OUT = Path(HOME, "Files", secrets.token_hex(4))
made_files, notes = [], []

def ext(p):
    return Path(p).suffix.lower().lstrip(".")

def source(p):
    real = os.path.realpath(os.path.expanduser(p))
    if not real.startswith((HOME + "/", "/home/shared/", "/tmp/")):
        raise Bad("Only files in your home, ~/Shared or /tmp can be used.")
    if not os.path.isfile(real):
        raise Bad("No such file: " + p)
    if not 0 < os.path.getsize(real) <= MAX_FILE:
        raise Bad("The file is empty." if not os.path.getsize(real) else "Files over 100 MB can't be used.")
    return real

def clean(name):
    return re.sub(r"[^\w.-]+", "-", name).strip("-.")[:60] or "file"

def out(stem, kind):
    OUT.mkdir(parents=True, exist_ok=True)
    p = OUT / (clean(stem) + "." + kind)
    n = 1
    while p.exists():
        n += 1
        p = OUT / (clean(stem) + "-" + str(n) + "." + kind)
    made_files.append(p)
    return p

def run(*args, timeout=240):
    r = subprocess.run([str(a) for a in args], stdin=subprocess.DEVNULL, capture_output=True, timeout=timeout)
    if r.returncode:
        raise Bad(Path(str(args[0])).name + " couldn't read or make this file.")
    return r.stdout.decode("utf-8", "replace")

def open_image(p):
    try:
        im = Image.open(p)
        im.load()
        return ImageOps.exif_transpose(im)
    except (Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise Bad("The picture is over 200 megapixels.")
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError):
        raise Bad("This picture is damaged or not a picture.")

SAVE = {"jpg": ("JPEG", {"quality": 92}), "jpeg": ("JPEG", {"quality": 92}), "webp": ("WEBP", {"quality": 90}),
        "avif": ("AVIF", {"quality": 75}), "png": ("PNG", {}), "gif": ("GIF", {}), "bmp": ("BMP", {}),
        "tiff": ("TIFF", {}), "tif": ("TIFF", {}), "ico": ("ICO", {})}

# Saved from the pixels alone, so place, camera and owner data never come along.
def save_image(im, p, **more):
    kind, how = SAVE.get(ext(p), SAVE["png"])
    if kind in ("JPEG", "BMP"):
        if im.mode in ("RGBA", "LA", "P", "PA"):
            top = im.convert("RGBA")
            im = Image.new("RGB", im.size, "white")
            im.paste(top, mask=top.getchannel("A"))
        im = im.convert("RGB")
    elif im.mode not in ("RGB", "RGBA", "L", "P", "LA"):
        im = im.convert("RGB")
    if kind in ("JPEG", "WEBP", "AVIF") and max(im.size) > (65500 if kind == "JPEG" else 16383):
        raise Bad("Too long for " + ext(p) + ". Use png, or split it first.")
    im.info = {}
    im.save(p, kind, **{**how, **more})
    return p

# Its own profile each time: two conversions at once would lock each other out.
def office(p, to, folder=None):
    folder = Path(folder or "/tmp/hexlop-office-" + secrets.token_hex(4))
    folder.mkdir(parents=True, exist_ok=True)
    profile = "/tmp/hexlop-profile-" + secrets.token_hex(4)
    pdf = ["--infilter=writer_pdf_import"] if ext(p) == "pdf" else []
    try:
        run("soffice", "-env:UserInstallation=file://" + profile, "--headless", "--norestore", *pdf,
            "--convert-to", to, "--outdir", folder, p, timeout=180)
    finally:
        shutil.rmtree(profile, ignore_errors=True)
    made = folder / (Path(p).stem + "." + to.split(":")[0])
    if not made.is_file():
        raise Bad("The document is damaged, locked with a password, or can't become " + to + ".")
    return made

def reader(p, password=None):
    from pypdf import PdfReader
    from pypdf.errors import PyPdfError
    try:
        r = PdfReader(p)
        if r.is_encrypted and not r.decrypt(password or ""):
            raise Bad("The PDF is locked. Ask the user for its password." if not password else "Wrong password.")
        len(r.pages)
        return r
    except (PyPdfError, ValueError, KeyError, RecursionError, AttributeError, TypeError):
        raise Bad("The PDF is damaged.")

OPS = {}
`;
