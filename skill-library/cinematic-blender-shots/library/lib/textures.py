"""Seamless, channel-packed, NON-COLOUR texture maps used by lib/mats/base.py. Pure numpy/scipy, deterministic.
Run:  python3 lib/textures.py [name ...]     -> textures/<name>.png
Every map is one RGB PNG: R = tone, G = height (for bump), B = mask. Colours are built in the shaders, so all bricks share one image.
name       px    tile    R                       G                   B
brick      4096  5.2 m   per-brick tone          relief              1 = brick face, 0 = mortar
stucco     4096  6.0 m   mottling, repairs       trowel, cracks      crack / peeled coat
roof       4096  10 m    patchy coating tone     seams, blisters     grime, ponding rings
asphalt    4096  8.0 m   aggregate tone          aggregate, cracks   cracks + tar sealant
sidewalk   4096  6.096 m per-flag tone           joints, broom       gum, spills, dirty joints
gravel     2048  2.0 m   per-stone tone          stone domes         gaps
asph_macro 2048  40 m    utility cuts            long sealed cracks  oil / stains
pavers     2048  3.2 m   per-paver tone          relief              1 = paver face
limestone  2048  3.6 m   per-block tone, pits    joints, pits        soot crust
concrete   2048  3.0 m   mottling, boards        boards, bug holes   pits, stains
galv       2048  1.5 m   spangle                 dents, scratches    white rust / dirt
rust       2048  2.0 m   dark to bright rust     flaking             threshold map for paint loss
wood       2048  2.4 m   per-plank tone, grain   grain, gaps         weather stains
streaks    2048  8x16 m  dark run-off            rust run-off        fine drips
grime      2048  any     large blotches          mid stains          fine grit
"""
import os, subprocess, sys, zlib
import numpy as np
try:
    from scipy import ndimage as ndi
    from scipy.spatial import cKDTree
except ImportError: pass                 # inside Blender only TILE is needed

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'textures')
F32 = np.float32
TILE = dict(brick=5.2, stucco=6.0, roof=10.0, asphalt=8.0, sidewalk=6.096, gravel=2.0, asph_macro=40.0, pavers=3.2,
            limestone=3.6, concrete=3.0, galv=1.5, rust=2.0, wood=2.4, streaks=8.0, grime=1.0)


# ------------------------------------------------------------------ helpers (all periodic)
def rng(s): return np.random.default_rng(zlib.crc32(str(s).encode()))
def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return (t * t * (3 - 2 * t)).astype(F32)
def mix(a, b, t): return a + (b - a) * t
def fbm(n, seed, beta=2.0, lo=1, hi=None, ax=1.0, ay=1.0):
    """Spectral noise, zero mean, unit std. Power ~ f^-beta between lo and hi cycles per tile. ax > 1 stretches along x."""
    w = np.fft.rfft2(rng(seed).standard_normal((n, n), dtype=F32))
    fx = np.fft.rfftfreq(n, 1 / n)[None] * ax; fy = np.fft.fftfreq(n, 1 / n)[:, None] * ay
    f = np.sqrt(fx * fx + fy * fy); hi = n / 2 if hi is None else hi
    a = np.where(f > 0, np.maximum(f, .5) ** (-beta / 2), 0) * np.exp(-(lo * .6 / np.maximum(f, 1e-6)) ** 4) * np.exp(-(f / hi) ** 2)
    x = np.fft.irfft2((w * a).astype(np.complex64), s=(n, n)).astype(F32)
    return (x - x.mean()) / (x.std() + 1e-9)
def u01(x, s=2.2): return np.clip(x / (2 * s) + .5, 0, 1).astype(F32)
def blur(x, s): return ndi.gaussian_filter(x, s, mode='wrap')
def grid(n, tile):
    a = ((np.arange(n, dtype=F32) + .5) * (tile / n)).astype(F32); return np.broadcast_to(a[None], (n, n)), np.broadcast_to(a[:, None], (n, n))
def warp(img, dx, dy):
    """Sample img at (x+dx, y+dy) pixels, periodic."""
    n = img.shape[0]; j, i = np.meshgrid(np.arange(n, dtype=F32), np.arange(n, dtype=F32))
    return ndi.map_coordinates(img, [i + dy, j + dx], order=1, mode='grid-wrap')
def cells(n, pts, seed, wob=0, wf=24):
    """Periodic Voronoi. pts = points per tile edge (jittered grid). Returns F1, F2 in units of mean spacing, and cell id."""
    r = rng(seed); g = (np.stack(np.meshgrid(np.arange(pts), np.arange(pts)), -1).reshape(-1, 2) + r.random((pts * pts, 2)) * .95) / pts
    t = cKDTree(np.mod(g, 1 - 1e-9), boxsize=1.0); y, x = np.meshgrid((np.arange(n) + .5) / n, (np.arange(n) + .5) / n, indexing='ij')
    if wob: x = x + fbm(n, (seed, 'wx'), 1.6, wf) * wob / pts; y = y + fbm(n, (seed, 'wy'), 1.6, wf) * wob / pts
    d, i = t.query(np.mod(np.stack([x, y], -1).reshape(-1, 2), 1 - 1e-9), k=2, workers=-1)
    return (d[:, 0] * pts).reshape(n, n).astype(F32), (d[:, 1] * pts).reshape(n, n).astype(F32), i[:, 0].reshape(n, n)
def splat(n, xy, w, sig):
    """Sum of point weights, gaussian blurred, peak of an isolated point = w."""
    a = np.zeros((n, n), F32); np.add.at(a, (np.mod(xy[:, 1], n).astype(int), np.mod(xy[:, 0], n).astype(int)), w)
    return blur(a, sig) * (2 * np.pi * sig * sig)
def walks(n, count, length, seed, turn=.06, branch=.0, heading=None):
    """Random-walk crack lines as a list of pixel points (periodic)."""
    r = rng(seed); P = []; todo = [(r.random(2) * n, r.random() * 2 * np.pi if heading is None else r.choice(heading) + r.normal() * .08, length * r.uniform(.4, 1)) for _ in range(count)]
    while todo:
        p, a, L = todo.pop(); m = int(L)
        if m < 8: continue
        da = np.cumsum(r.normal(0, turn, m)); da = da - ndi.uniform_filter1d(da, min(m, 161)) * .55
        step = np.stack([np.cos(a + da), np.sin(a + da)], 1); q = p + np.cumsum(step, 0); P.append(q)
        if r.random() < branch: k = r.integers(m // 4, m); todo.append((q[k], a + da[k] + r.choice([-1, 1]) * r.uniform(.5, 1.2), L * .5))
    return np.concatenate(P)
def line(n, pts, width):
    """Soft line mask 0..1 through dense points."""
    a = np.zeros((n, n), F32); a[np.mod(pts[:, 1], n).astype(int), np.mod(pts[:, 0], n).astype(int)] = 1
    return np.clip(blur(a, width) * width * 2.6, 0, 1)
def rects(n, tile, seed, count, wr, hr, edge=1.2, rough=.0):
    """Yield (mask, r) of soft axis-aligned rectangles, periodic."""
    r = rng(seed); x, y = grid(n, tile); wb = fbm(n, (seed, 'e'), 1.8, 12) * rough if rough else 0; px = tile / n
    for _ in range(count):
        c = r.random(2) * tile; h = r.uniform(*wr) / 2, r.uniform(*hr) / 2
        dx = np.abs((x - c[0] + tile / 2) % tile - tile / 2) - h[0]; dy = np.abs((y - c[1] + tile / 2) % tile - tile / 2) - h[1]
        d = np.maximum(dx, dy) + wb
        yield d.astype(F32), r
def save(name, R, G, B):
    a = (np.clip(np.stack([np.broadcast_to(k, R.shape) for k in (R, G, B)], -1), 0, 1) * 255 + .5).astype(np.uint8)[::-1]   # row 0 = v 0
    os.makedirs(OUT, exist_ok=True); h, w = a.shape[:2]; p = os.path.join(OUT, name + '.png')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-i', '-', '-frames:v', '1',
                    '-compression_level', '3', p + '.tmp.png'], input=a.tobytes(), check=True); os.replace(p + '.tmp.png', p)
    print(f'{name}: {w}px  mean R {R.mean():.3f} G {np.mean(G):.3f} B {np.mean(B):.3f}  {os.path.getsize(p)/1e6:.1f} MB', flush=True)


# ------------------------------------------------------------------ maps
def bricklike(n, tile, L, H, joint, seed, header_every=0, warp_m=.0012, tone_sd=.15, dark=.07, light=.05, stagger=.5, chips=1.0):
    """Coursed units: returns tone (per unit), face mask, relief."""
    r = rng(seed); x, y = grid(n, tile); nc = round(tile / H); nb = round(tile / L)
    x = x + fbm(n, (seed, 1), 1.5, 60, 900) * warp_m; y = y + fbm(n, (seed, 2), 1.5, 60, 900) * warp_m + fbm(n, (seed, 3), 2, 2, 14) * warp_m
    c = np.floor(y / H).astype(int) % nc; hd = (c % header_every == header_every - 1) if header_every else np.zeros_like(c, bool)
    off = (c % 2) * stagger * L + r.normal(0, joint * .25, nc)[c]; lw = np.where(hd, L / 2, L)
    xx = np.where(hd, x + L / 4, x + off) % tile; k = np.floor(xx / lw).astype(int); fx = xx - k * lw; fy = (y % tile) - np.floor((y % tile) / H) * H
    uid = (c * (2 * nb + 1) + k) % 99991; T = r.random(99991)
    d = np.minimum(np.minimum(fx, lw - fx), np.minimum(fy, H - fy)) - joint / 2
    d = d + np.minimum(0, fbm(n, (seed, 4), 1.2, 120, 1400) + 1.2) * .0012 * chips                # nibbled arrises
    face = sstep(0, .0022, d); tone = r.normal(0, tone_sd, 99991)
    tone = np.where(T < dark, tone - r.uniform(.12, .32, 99991), tone); tone = np.where(T > 1 - light, tone + r.uniform(.15, .32, 99991), tone)
    relief = sstep(0, .006, d) * .8 + r.uniform(-.1, .1, 99991)[uid] + (r.uniform(-1, 1, 99991)[uid] * (fx / lw - .5) + r.uniform(-1, 1, 99991)[uid[::-1, ::-1]] * 0) * .10
    return tone[uid].astype(F32), face, relief.astype(F32), uid

def brick(n=4096):
    t = TILE['brick']; tone, face, rel, _ = bricklike(n, t, .2, .065, .0095, 'brick', header_every=8)
    grain = fbm(n, 'bg', .7, 200); spots = fbm(n, 'bs', 1.1, 260, 1300); region = fbm(n, 'br', 2.4, 1, 10)
    R = .52 + tone + region * .045 + grain * .035 + np.where(spots > 2.1, -.22, 0) * face
    m = .5 + fbm(n, 'bm', 1.6, 2, 600) * .13 + grain * .05; R = mix(m, R, face)                                  # mortar has its own tone in R
    pit = sstep(1.9, 2.8, spots) * .25
    G = .22 + grain * .02 + fbm(n, 'bh', 1.2, 60, 900) * .035; G = mix(G, .28 + rel * .72 + grain * .022 - pit, face)
    save('brick', R, G, face)

def stucco(n=4096):
    cloud = fbm(n, 's1', 2.3, 1, 200); mid = fbm(n, 's2', 1.7, 12, 900); sand = fbm(n, 's3', .3, 500); arcs = fbm(n, 's4', 1.6, 20, 500, ax=.45)
    R = .55 + cloud * .075 + mid * .055 + sand * .03; G = .62 + arcs * .05 + mid * .03 + sand * .028
    for d, r in rects(n, 6, 'srep', 9, (.5, 1.9), (.3, 1.4), rough=.03):                                           # render repairs
        k = 1 - sstep(-.006, .006, d); R = R + k * r.uniform(-.14, .13); G = G + k * .035
    w = warp(fbm(n, 's5', 2.1, 3, 400), mid * 9, arcs * 9); peel = sstep(1.62, 1.74, w + fbm(n, 's6', 1.2, 60) * .12)    # lost top coat
    rim = np.clip(sstep(1.38, 1.62, w) - peel, 0, 1)
    f1, f2, _ = cells(n // 2, 7, 'sc', wob=.22, wf=14); e = ndi.zoom(f2 - f1, 2, order=1, grid_mode=True, mode='grid-wrap')
    mask = sstep(.2, 1.1, fbm(n, 's7', 2.4, 1, 12)); crack = (1 - sstep(.002, .009, e)) * mask
    hair = line(n, walks(n, 42, 1500, 'hair', .10, .5), 1.1) * .8; crack = np.clip(crack + hair, 0, 1)
    R = R + rim * .10 - crack * .25; G = G - peel * .42 - crack * .3 + rim * .06 - peel * (fbm(n, 's8', 1.0, 80) * .03)
    save('stucco', R, G, np.maximum(peel, crack * .75))

def roof(n=4096):
    t = 10; big = fbm(n, 'r1', 2.5, 1, 60); mid = warp(fbm(n, 'r2', 1.8, 6, 900), big * 22, np.roll(big, 900, 1) * 22); fine = fbm(n, 'r3', .9, 160)
    brush = fbm(n, 'r4', 1.5, 30, 900, ax=.12) * .5 + fbm(n, 'r5', 1.5, 30, 900, ay=.12) * .5
    R = .58 + big * .075 + mid * .085 + brush * .018 + fine * .035; G = .5 + mid * .02 + fine * .018; x, y = grid(n, t); px = t / n
    wob = fbm(n, 'r6', 2, 4, 120) * .012
    sy = (y + wob) % 1.0; c = np.floor(((y + wob) % t) / 1.0).astype(int) % 10; off = rng('rs').random(10)[c] * t                # 1 m lapped sheets
    R = R + rng('rs2').normal(0, .055, 10)[c]; lap = np.exp(-np.abs(sy - .5) / .003); G = G + sstep(0, .012, sy - .5) * .10 - sstep(.012, .6, sy - .5) * .10
    bleed = np.exp(-((sy - .488) / (.013 + .006 * fbm(n, 'r7', 1.6, 12, 200))) ** 2)                                          # bitumen squeezed from the lap
    hx = np.abs(((x + off + wob) % 5.0) - 2.5); bleed = np.maximum(bleed, np.exp(-((hx - .0) / .014) ** 2)); G = G + bleed * .05
    B = bleed * .75
    for d, r in rects(n, t, 'rp', 22, (.25, 1.6), (.2, 1.1), rough=.012):                                                  # patches with smeared edges
        k = 1 - sstep(-.004, .004, d); v = r.choice([-1, 1], p=[.45, .55]) * r.uniform(.08, .24); R = mix(R, R * .55 + .26 + v, k); G = G + k * .10
        B = np.maximum(B * (1 - k * .8), np.exp(-(d / r.uniform(.01, .03)) ** 2) * r.uniform(.2, .75))
    for d, r in rects(n, t, 'rd', 9, (.03, .12), (1.0, 5.0), rough=.02): B = np.maximum(B, (1 - sstep(-.02, .03, d)) * r.uniform(.25, .7))   # tar drags
    pond = warp(fbm(n, 'r8', 2.6, 2, 160), mid * 6, brush * 6); ring = np.zeros_like(pond)
    for lv, w, a in ((.75, .035, .6), (.92, .05, .35), (1.15, .03, .45), (1.45, .06, .3)): ring = np.maximum(ring, np.exp(-((pond - lv) / w) ** 2) * a)
    dirt = sstep(.25, 1.7, mid * .55 + pond * .75 + fine * .2) * .85; B = np.clip(np.maximum(B, ring * .8) + dirt, 0, 1)
    speck = sstep(2.3, 3.0, fbm(n, 'r9', .5, 250, 900)); B = np.maximum(B, speck * .9); chip = sstep(1.9, 2.1, warp(fbm(n, 'r10', 1.7, 14, 600), mid * 5, fine * 3))
    B = np.maximum(B, chip); G = G - chip * .12
    f1, _, _ = cells(n // 4, 9, 'rb'); bl = ndi.zoom(sstep(.0, .22, .22 - f1), 4, order=1, grid_mode=True, mode='grid-wrap') * sstep(.4, .9, fbm(n, 'r11', 2, 1, 8)); G = G + bl * .22
    crack = line(n, walks(n, 60, 500, 'rcr', .12, .7), 1.2); B = np.maximum(B, crack * .8); G = G - crack * .12
    save('roof', R, G, B)

def asphalt(n=4096):
    f1, f2, i = cells(n, 620, 'as', wob=.12, wf=300); r = rng('ast'); s = r.normal(0, 1, i.max() + 1)[i].astype(F32); dome = np.clip(1 - f1 / .75, 0, 1)   # ~13 mm aggregate
    cl = fbm(n, 'a1', 2.2, 1, 80); fine = fbm(n, 'a2', .6, 500); wear = sstep(-.6, 1.4, fbm(n, 'a3', 1.9, 3, 200))                              # where binder wore off
    R = .42 + cl * .05 + fine * .05 + s * dome * .10 * (.4 + wear) + np.where(s > 1.9, .22, 0) * dome * wear
    G = .55 + dome * .22 * (.5 + wear * .6) * (1 + s * .25) + fine * .03 - .12
    g1, g2, _ = cells(n // 2, 34, 'alli', wob=.3, wf=40); e = ndi.zoom(g2 - g1, 2, order=1, grid_mode=True, mode='grid-wrap')
    al = (1 - sstep(.02, .085, e)) * sstep(1.15, 1.5, fbm(n, 'a4', 2.4, 1, 12))                                                                      # alligator cracking
    lc = line(n, walks(n, 16, 3400, 'alc', .07, .7), 1.7); crack = np.clip(al + lc, 0, 1)
    tw = walks(n, 2, 2600, 'atar', .045, .3); tl = line(n, tw, 7); tar = np.clip(tl * 1.6 - .35 + fbm(n, 'a5', 1.6, 60, 500) * .16, 0, 1) * (tl > .08)
    G = mix(G - crack * .38, .68, tar); R = mix(R - crack * .2, .12 + fine * .02, tar * .9)
    save('asphalt', R, G, np.maximum(crack * .8, tar))

def asph_macro(n=2048):
    t = 40; cl = fbm(n, 'm1', 2.1, 2, 400); R = .5 + cl * .05; G = np.zeros((n, n), F32); B = np.zeros((n, n), F32)
    for d, r in rects(n, t, 'mcut', 34, (.8, 3.6), (1.2, 7), rough=.012):                                                   # utility cuts, random age
        k = 1 - sstep(-.02, .02, d); R = mix(R, .5 + r.uniform(-.28, .26) + cl * .03, k); G = np.maximum(G * (1 - k * .8), np.exp(-(d / .045) ** 2) * r.uniform(.2, 1))
    for d, r in rects(n, t, 'mtr', 6, (.5, .9), (14, 30), rough=.01):                                                      # long trenches
        k = 1 - sstep(-.02, .02, d); R = mix(R, .5 + r.uniform(-.25, .2) + cl * .03, k); G = np.maximum(G * (1 - k), np.exp(-(d / .04) ** 2) * .8)
    G = np.maximum(G, line(n, walks(n, 26, 900, 'mcr', .05, .7), 1.3) * .9)
    r = rng('moil'); q = r.random((900, 2)) * n; sg = r.choice([1.5, 2.5, 5, 9], 900, p=[.4, .35, .18, .07])
    for s in (1.5, 2.5, 5, 9): k = sg == s; B = np.maximum(B, np.clip(splat(n, q[k], r.uniform(.2, .9, k.sum()), s), 0, 1))
    B = np.clip(B * (1 + fbm(n, 'mo', 1.2, 80) * .25) + sstep(.9, 2.4, fbm(n, 'm3', 2.0, 3, 300)) * .45, 0, 1); save('asph_macro', R, G, B)

def sidewalk(n=4096):
    t = TILE['sidewalk']; L = t / 4; x, y = grid(n, t); w = fbm(n, 'w0', 1.6, 20, 600) * .0012; i, j = np.floor(x / L).astype(int) % 4, np.floor(y / L).astype(int) % 4
    d = np.minimum(L / 2 - np.abs((x + w) % L - L / 2), L / 2 - np.abs((y + w) % L - L / 2)); r = rng('sw'); ts = r.normal(0, .025, (4, 4))          # strong per-flag tone is added in the shader, unrepeated
    cl = fbm(n, 'w1', 2.1, 2, 300); mid = fbm(n, 'w2', 1.6, 20, 900); fine = fbm(n, 'w3', .4, 500); broom = fbm(n, 'w4', .8, 200, ax=.03)
    R = .56 + ts[j, i] + cl * .045 + mid * .045 + fine * .04 + sstep(.02, .0, np.abs(d - .035)) * .05; J = 1 - sstep(.003, .0065, d)
    G = .7 + broom * .035 + fine * .035 + mid * .015 + r.normal(0, .035, (4, 4))[j, i] - J * .45; crack = line(n, walks(n, 9, 1500, 'swc', .09, .6), 1.5)
    q = rng('gum'); m = 620; gp = q.random((m, 2)) * n; gs = q.choice([5, 8, 11], m, p=[.45, .4, .15]); gum = np.zeros((n, n), F32)
    for s in (5, 8, 11): k = gs == s; gum = np.maximum(gum, sstep(.28, .5, splat(n, gp[k], np.ones(k.sum()), s) + fine * .03) * .8)
    q = rng('spill'); sp = splat(n // 4, q.random((60, 2)) * n / 4, q.uniform(.3, 1, 60), 16); sp = ndi.zoom(sp, 4, order=1, grid_mode=True, mode='grid-wrap'); spill = sstep(.3, .45, sp + mid * .09) * .35
    dirt = np.exp(-np.maximum(d, 0) / .03) * .35; B = np.clip(np.maximum.reduce([gum, J * .95, crack * .9]) + spill + dirt + sstep(.8, 2.6, cl + mid * .5) * .4, 0, 1)
    save('sidewalk', R, G - crack * .3 + gum * .05, B)

def gravel(n=2048):
    f1, f2, i = cells(n, 105, 'gv', wob=.10, wf=60); r = rng('gvt'); m = i.max() + 1; tone = r.normal(0, .17, m)[i]; e = f2 - f1; h = sstep(0, .55, e) * (.55 + r.random(m)[i] * .45)
    fine = fbm(n, 'gf', .8, 120); R = .5 + tone + fine * .05 + fbm(n, 'gc', 2, 1, 12) * .05; save('gravel', R, h * .9 + fine * .02, 1 - sstep(.04, .22, e))

def pavers(n=2048):
    tone, face, rel, uid = bricklike(n, 3.2, .2, .1, .005, 'pav', warp_m=.0008, tone_sd=.15, dark=.08, light=.07, chips=.7); g = fbm(n, 'pg', .7, 120)
    R = mix(.35 + g * .07, .5 + tone + g * .05, face); save('pavers', R, mix(.3, .35 + rel * .6, face) + g * .025, face)

def limestone(n=2048):
    t = 3.6; x, y = grid(n, t); H = .6; c = np.floor(y / H).astype(int) % 6; r = rng('lime'); off = np.array([0, .6, .3, .9, .15, .75])[c]; xx = (x + off) % t; k = np.floor(xx / 1.2).astype(int); fx = xx - k * 1.2; fy = y % H
    w = fbm(n, 'l0', 1.5, 30, 600) * .0012; d = np.minimum(np.minimum(fx, 1.2 - fx), np.minimum(fy, H - fy)) + w; J = 1 - sstep(.003, .007, d)
    bed = fbm(n, 'l1', 1.7, 10, 500, ay=.15); cl = fbm(n, 'l2', 2.1, 2, 200); fine = fbm(n, 'l3', .6, 220); pit = sstep(2.0, 2.7, fbm(n, 'l4', .9, 90, 500))
    R = .56 + r.normal(0, .075, (6, 3))[c, k] + bed * .04 + cl * .05 + fine * .03 - pit * .16 - J * .18; G = .65 + fine * .035 + bed * .03 - pit * .25 - J * .4 + r.normal(0, .025, (6, 3))[c, k]
    soot = np.clip(sstep(.3, 2.2, warp(fbm(n, 'l5', 2.0, 3, 300), cl * 14, bed * 14)) * .9 + np.exp(-np.maximum(d, 0) / .02) * .25, 0, 1); save('limestone', R, G, np.maximum(soot, J * .6))

def concrete(n=2048):
    t = 3.0; x, y = grid(n, t); cl = fbm(n, 'c1', 2.2, 1, 120); mid = fbm(n, 'c2', 1.6, 12, 700); fine = fbm(n, 'c3', .5, 260); r = rng('conc')
    b = np.floor(x / .15).astype(int) % 20; fx = np.abs(x % .15 - .075); ln = sstep(.0718, .0745, fx); vg = fbm(n, 'c4', 1.3, 40, 900, ax=.06)                          # board marks run vertically
    f1, _, i = cells(n, 70, 'bug', wob=.1, wf=60); rr = r.random(i.max() + 1); hole = np.where(rr[i] < .16, 1 - sstep(.10, .16, f1 / (.5 + rr[i] * 6)), 0)
    R = .55 + cl * .06 + mid * .05 + fine * .03 + r.normal(0, .03, 20)[b] + vg * .025 - hole * .2 - ln * .06; G = .65 + r.normal(0, .02, 20)[b] + vg * .025 + fine * .03 - hole * .4 + ln * .06 * (mid > -.5)
    save('concrete', R, G, np.clip(hole * .9 + sstep(.4, 2.4, warp(fbm(n, 'c5', 2.0, 2, 300), mid * 12, vg * 8)) * .8, 0, 1))

def galv(n=2048):
    f1, f2, i = cells(n, 110, 'gz', wob=.18, wf=90); r = rng('gzt'); m = i.max() + 1; a = r.random(m)[i]; x, y = grid(n, 1.5); th = r.random(m)[i] * np.pi
    fern = np.sin((x * np.cos(th) + y * np.sin(th)) * 2600) * .05; fine = fbm(n, 'z1', .8, 200); cl = fbm(n, 'z2', 2.1, 1, 200)
    R = .5 + (a - .5) * .42 + fern + fine * .03 + cl * .05; sc = line(n, walks(n, 60, 260, 'zs', .004), .7) * .5
    blot = warp(fbm(n, 'z3', 1.9, 3, 500), cl * 16, fine * 3); G = .55 + fbm(n, 'z4', 2.6, 2, 16) * .10 + fine * .015 - sc * .2
    save('galv', R + sc * .2, G, np.clip(sstep(.5, 2.0, blot) * .85 + sstep(2.2, 3, fine) * .4, 0, 1))

def rust(n=2048):
    cl = fbm(n, 'u1', 2.0, 2, 500); mid = warp(fbm(n, 'u2', 1.6, 12), cl * 10, np.roll(cl, 300, 0) * 10); fine = fbm(n, 'u3', .7, 250); pit = sstep(1.2, 2.2, fbm(n, 'u4', 1.0, 90, 500))
    flake = sstep(.6, .75, mid + fine * .15); R = .5 + cl * .10 + mid * .12 + fine * .07 - pit * .2 + flake * .1; G = .5 + mid * .08 + fine * .06 - pit * .25 + flake * .18
    loss = warp(fbm(n, 'u5', 1.7, 4), mid * 5, fine * 3); save('rust', R, G, u01(loss, 2.8))

def wood(n=2048):
    t = 2.4; x, y = grid(n, t); W = .15; r = rng('wood'); p = np.floor(x / W).astype(int) % 16; fx = x % W; cut = r.random(16) * t; pid = p * 2 + ((y + cut[p]) % t > 1.35)
    gr = fbm(n, 'o1', 1.5, 40, ax=.05); gr2 = fbm(n, 'o2', 1.1, 160, ax=.04); cl = fbm(n, 'o3', 2.2, 2, 150, ax=.35); sh = r.integers(0, n, 16); gr = gr[(np.arange(n)[:, None] + sh[p]) % n, np.arange(n)[None]]
    gap = 1 - sstep(.0015, .006, np.minimum(fx, W - fx) + gr2 * .0005); yy = (y + cut[p]) % t; butt = 1 - sstep(.001, .004, np.minimum(np.abs(yy - 1.35), np.minimum(yy, t - yy))); gap = np.maximum(gap, butt)
    q = rng('knot'); kn = splat(n, q.random((70, 2)) * n, q.uniform(.5, 1, 70), 7); chk = sstep(1.9, 2.4, fbm(n, 'o4', 1.2, 120, ax=.02))
    R = .52 + r.normal(0, .12, 32)[pid] + gr * .07 + gr2 * .05 + cl * .05 - gap * .4 - np.clip(kn, 0, 1) * .25 - chk * .2; G = .62 + (1 - (fx / W * 2 - 1) ** 2) * .12 + gr * .03 + gr2 * .04 + r.normal(0, .04, 32)[pid] - gap * .55 - chk * .15
    save('wood', R, G, np.clip(sstep(.2, 2.2, cl + gr * .4) * .8 + gap * .9, 0, 1))

def streaks(n=2048):
    def layer(seed, count, wr, lr, wob=1.6, density=None):
        r = rng(seed); a = np.zeros((n, n), F32); jj = np.arange(n)
        for _ in range(count):
            x0, y0 = r.random(2) * n; w = np.exp(r.uniform(*np.log(wr))); L = int(np.exp(r.uniform(*np.log(lr)))); s = np.arange(L) / L; amp = r.uniform(.25, 1)
            cx = x0 + np.cumsum(r.normal(0, .035 * wob, L)); inten = amp * np.minimum(1, s * 30) * (1 - s) ** r.uniform(.6, 1.8); ww = w * (1 - .55 * s); k = int(w * 3) + 2
            X = np.arange(-k, k + 1)[None] + np.floor(cx)[:, None]; val = inten[:, None] * np.exp(-((X - cx[:, None]) / ww[:, None]) ** 2)
            rows = (int(y0) - np.arange(L)) % n; np.maximum.at(a, (np.broadcast_to(rows[:, None], X.shape), X.astype(int) % n), val.astype(F32))
        return a
    nz = fbm(n, 'k1', 1.4, 20, ax=.12); wide = layer('kw', 170, (6, 34), (300, 1500), 2) * .75; R = np.maximum(wide, layer('kd', 1100, (1.2, 5), (120, 900))) * np.clip(.85 + nz * .28, 0, 1.2)
    G = np.maximum(layer('kr', 60, (3, 15), (200, 1100)), layer('kr2', 220, (1, 4), (60, 600))) * np.clip(.85 + nz * .3, 0, 1.2); B = np.maximum(u01(nz) * .45, layer('kf', 2600, (.8, 2.2), (50, 420)))
    save('streaks', R, G, B)

def grime(n=2048):
    a = fbm(n, 'g1', 2.3, 2, 500); b = fbm(n, 'g2', 1.9, 5); c = fbm(n, 'g3', 1.0, 60); d = warp(b, a * 40, np.roll(a, 700, 1) * 40)
    save('grime', u01(a, 2.6), u01(d + c * .12, 2.6), np.clip(u01(c * .6 + fbm(n, 'g4', .4, 300) * .6, 3) + sstep(2.6, 3.3, c) * .4, 0, 1))

ALL = [grime, streaks, brick, stucco, roof, asphalt, sidewalk, gravel, asph_macro, pavers, limestone, concrete, galv, rust, wood]
if __name__ == '__main__':
    import time
    want = sys.argv[1:]; want = want[:want.index('#')] if '#' in want else want          # a pasted comment is not a map name
    bad = set(want) - {f.__name__ for f in ALL}
    if bad: raise SystemExit(f'unknown map {sorted(bad)}; choose from {[f.__name__ for f in ALL]}')
    for f in ALL:
        if not want or f.__name__ in want:
            t0 = time.time(); f(); print(f'   {time.time()-t0:.1f}s', flush=True)
