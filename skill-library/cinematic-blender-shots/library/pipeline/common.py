import sys, os, glob, ctypes, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def look(section):
    """optional overrides from look.json next to scene.py: {\"haze\": {...}, \"grade\": {...}}. Without the file you get the exact look of the film."""
    import json; p = ROOT + '/look.json'; return json.load(open(p)).get(section, {}) if os.path.exists(p) else {}
def _blender_root():
    """folder that holds Blender's bundled python and libraries (macOS, Linux, Windows); only used as a fallback"""
    b = os.environ.get('BLENDER') or '/Applications/Blender.app/Contents/MacOS/Blender'; d = os.path.dirname(os.path.realpath(b)); return os.path.join(os.path.dirname(d), 'Resources') if d.endswith('MacOS') else d
def _oiio():
    try: import OpenImageIO as m; return m                                   # pip install OpenImageIO
    except ImportError: pass
    import importlib.util
    for d in glob.glob(_blender_root() + '/*/python/lib/python3*/site-packages/OpenImageIO') + glob.glob(_blender_root() + '/*/python/lib/site-packages/OpenImageIO'):
        try: s = importlib.util.spec_from_file_location('OpenImageIO', d + '/__init__.py', submodule_search_locations=[d]); m = importlib.util.module_from_spec(s); sys.modules['OpenImageIO'] = m; s.loader.exec_module(m); return m
        except Exception: sys.modules.pop('OpenImageIO', None)
    raise SystemExit('OpenImageIO not found: pip install OpenImageIO')
oiio = _oiio()
def _oidn():
    """Intel Open Image Denoise: the copy that ships inside Blender, or OIDN_LIB=/path/to/library"""
    c = [os.environ.get('OIDN_LIB')] + [p for q in ('lib/libOpenImageDenoise.dylib', 'lib/libOpenImageDenoise.so*', 'blender.shared/OpenImageDenoise.dll', 'OpenImageDenoise.dll') for p in sorted(glob.glob(os.path.join(_blender_root(), q)))]
    for p in c:
        if p and os.path.exists(p): return ctypes.CDLL(p)
    raise SystemExit('OpenImageDenoise library not found; set OIDN_LIB')
def read_exr(path, want=None):
    """-> dict channelname -> float32 [h,w]; reads all subimages. want: substring filter list"""
    i = oiio.ImageInput.open(path)
    if not i: raise IOError(path + ': ' + oiio.geterror())
    out = {}; s = 0
    while i.seek_subimage(s, 0):
        sp = i.spec(); a = i.read_image(s, 0, 0, sp.nchannels, oiio.FLOAT)
        for k, n in enumerate(sp.channelnames):
            full = n if '.' in n and not sp.getattribute('name') else f"{sp.getattribute('name') or ''}.{n}"
            if want is None or any(w in full for w in want): out[full] = a[..., k].copy()
        s += 1
    i.close(); return out
def write_exr(path, chans, half=True, comp='zip'):
    n = list(chans); a = np.stack([chans[k] for k in n], -1).astype(np.float16 if half else np.float32); h, w, c = a.shape
    sp = oiio.ImageSpec(w, h, c, oiio.HALF if half else oiio.FLOAT); sp.channelnames = n; sp.attribute('compression', comp)
    o = oiio.ImageOutput.create(path); tmp = path + '.tmp.exr'
    if not o.open(tmp, sp) or not o.write_image(a): raise IOError(o.geterror())
    o.close(); os.replace(tmp, path)
class OIDN:
    def __init__(s, metal=True):
        L = s.L = _oidn(); vp = ctypes.c_void_p
        L.oidnNewDevice.restype = vp; L.oidnNewFilter.restype = vp; L.oidnNewFilter.argtypes = [vp, ctypes.c_char_p]; L.oidnCommitDevice.argtypes = [vp]
        L.oidnSetSharedFilterImage.argtypes = [vp, ctypes.c_char_p, vp, ctypes.c_int] + [ctypes.c_size_t]*5
        L.oidnSetFilterBool.argtypes = [vp, ctypes.c_char_p, ctypes.c_bool]; L.oidnSetFilterInt.argtypes = [vp, ctypes.c_char_p, ctypes.c_int]
        for f in ('oidnCommitFilter', 'oidnExecuteFilter', 'oidnReleaseFilter'): getattr(L, f).argtypes = [vp]
        L.oidnGetDeviceError.argtypes = [vp, ctypes.POINTER(ctypes.c_char_p)]
        s.d = L.oidnNewDevice(1); L.oidnCommitDevice(s.d); s.err()         # CPU device: accepts plain numpy memory of any size
    def err(s):
        e = ctypes.c_char_p()
        if s.L.oidnGetDeviceError(s.d, ctypes.byref(e)): raise RuntimeError(e.value)
    def run(s, color, albedo=None, normal=None, clean=False, hdr=True):
        L = s.L; f = L.oidnNewFilter(s.d, b'RT'); h, w = color.shape[:2]; out = np.empty((h, w, 3), np.float32); keep = []
        def img(n, a):
            a = np.ascontiguousarray(a, np.float32); keep.append(a); L.oidnSetSharedFilterImage(f, n, a.ctypes.data, 3, w, h, 0, 0, 0)
        for n, a in ((b'color', color), (b'albedo', albedo), (b'normal', normal)):
            if a is not None: img(n, a)
        keep.append(out); L.oidnSetSharedFilterImage(f, b'output', out.ctypes.data, 3, w, h, 0, 0, 0)
        L.oidnSetFilterBool(f, b'hdr', hdr); L.oidnSetFilterBool(f, b'cleanAux', clean); L.oidnSetFilterInt(f, b'quality', 6)
        L.oidnCommitFilter(f); L.oidnExecuteFilter(f); s.err(); L.oidnReleaseFilter(f); return out
    def aux(s, name, a):
        """prefilter a noisy albedo/normal buffer"""
        L = s.L; f = L.oidnNewFilter(s.d, b'RT'); h, w = a.shape[:2]; a = np.ascontiguousarray(a, np.float32); out = np.empty_like(a)
        for n, b in ((name.encode(), a), (b'output', out)): L.oidnSetSharedFilterImage(f, n, b.ctypes.data, 3, w, h, 0, 0, 0)
        L.oidnSetFilterInt(f, b'quality', 6); L.oidnCommitFilter(f); L.oidnExecuteFilter(f); s.err(); L.oidnReleaseFilter(f); return out
    def beauty(s, c, alb, nrm): return s.run(c, s.aux('albedo', alb), s.aux('normal', nrm), True)

class OIDNFast:
    """GPU denoiser in overlapping strips: small memory footprint, same filter and quality as the CPU one"""
    def __init__(s):
        L = s.L = _oidn(); vp, sz = ctypes.c_void_p, ctypes.c_size_t
        for f, r, a in (('oidnNewDevice', vp, [ctypes.c_int]), ('oidnCommitDevice', None, [vp]), ('oidnNewBuffer', vp, [vp, sz]), ('oidnWriteBuffer', None, [vp, sz, sz, vp]), ('oidnReadBuffer', None, [vp, sz, sz, vp]), ('oidnReleaseBuffer', None, [vp]),
                        ('oidnNewFilter', vp, [vp, ctypes.c_char_p]), ('oidnSetFilterImage', None, [vp, ctypes.c_char_p, vp, ctypes.c_int, sz, sz, sz, sz, sz]), ('oidnSetFilterBool', None, [vp, ctypes.c_char_p, ctypes.c_bool]), ('oidnSetFilterInt', None, [vp, ctypes.c_char_p, ctypes.c_int]),
                        ('oidnSetFilterFloat', None, [vp, ctypes.c_char_p, ctypes.c_float]), ('oidnCommitFilter', None, [vp]), ('oidnExecuteFilter', None, [vp]), ('oidnReleaseFilter', None, [vp]), ('oidnGetDeviceError', ctypes.c_int, [vp, ctypes.POINTER(ctypes.c_char_p)])):
            g = getattr(L, f); g.restype = r; g.argtypes = a
        s.d = L.oidnNewDevice(0); L.oidnCommitDevice(s.d); s.err()          # 0 = fastest device present: CUDA, HIP, Metal, SYCL, else CPU
    def err(s):
        e = ctypes.c_char_p()
        if s.L.oidnGetDeviceError(s.d, ctypes.byref(e)): raise RuntimeError(e.value)
    def _f(s, w, h, imgs, out, hdr=False, clean=False, scale=None):
        L = s.L; f = L.oidnNewFilter(s.d, b'RT')
        for n, b in imgs + [(b'output', out)]: L.oidnSetFilterImage(f, n, b, 3, w, h, 0, 0, 0)
        L.oidnSetFilterBool(f, b'hdr', hdr); L.oidnSetFilterBool(f, b'cleanAux', clean); L.oidnSetFilterInt(f, b'quality', 6)
        if scale: L.oidnSetFilterFloat(f, b'inputScale', scale)
        L.oidnCommitFilter(f); L.oidnExecuteFilter(f); s.err(); L.oidnReleaseFilter(f)
    def beauty(s, c, al, nr, strip=1100, pad=160):
        H, W = c.shape[:2]; out = np.empty((H, W, 3), np.float32); L = s.L
        lum = np.maximum(c[::4, ::4] @ np.array([.2126, .7152, .0722], np.float32), 1e-8); sc = float(.18/np.exp(np.log(lum+1e-5).mean()))      # one exposure for all strips, so no seams
        for y in range(0, H, strip):
            a, b = max(0, y-pad), min(H, y+strip+pad); h = b-a; n = h*W*12; B = [L.oidnNewBuffer(s.d, n) for _ in range(6)]; s.err()
            for k, v in zip(B, (c, al, nr)): v = np.ascontiguousarray(v[a:b], np.float32); L.oidnWriteBuffer(k, 0, n, v.ctypes.data)
            s._f(W, h, [(b'albedo', B[1])], B[3]); s._f(W, h, [(b'normal', B[2])], B[4]); s._f(W, h, [(b'color', B[0]), (b'albedo', B[3]), (b'normal', B[4])], B[5], True, True, sc)
            t = np.empty((h, W, 3), np.float32); L.oidnReadBuffer(B[5], 0, n, t.ctypes.data); e = min(H, y+strip); out[y:e] = t[y-a:e-a]
            for k in B: L.oidnReleaseBuffer(k)
        return out
