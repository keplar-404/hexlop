"""comp.py <beauty_dir[,beauty_dir2..]> <out_dir> --frames 120 [--steam DIR] [--sun DIR] [--scale 0.5] [--nohaze] [--nograde] [--raw16]
Averages passes -> OIDN -> haze with light shafts -> steam -> glow -> filmic grade -> 16-bit PNG"""
import sys, os, time, json, argparse
from common import *
from scipy import ndimage as ni
import atmos
def pick(ch, name): return np.stack([ch[k] for k in ch if f'.{name}.' in k and k[-1] in 'RGBXYZ'][:3], -1)
def _odd(w): return max(3, int(w/1100)|1)
def distance(mist, z, lens):
    """ray distance in metres: the antialiased mist pass, with speckle from see-through surfaces clamped to the neighbourhood of the first solid hit"""
    h, w = z.shape; x = ((np.arange(w, dtype=np.float32)+.5)/w-.5)*36/lens; y = ((np.arange(h, dtype=np.float32)+.5)/h-.5)*36/lens*h/w
    d = np.minimum(z, 2000)*np.sqrt(1+x[None]**2+y[:, None]**2); return np.clip(mist*600, ni.minimum_filter(d, _odd(w))-.5, ni.maximum_filter(d, _odd(w))+.5)
def load(dirs, f, lens=None):
    lens = lens or float(np.load(ROOT+'/pipeline/cams.npz')['lens'])
    acc = None; n = 0
    for d in dirs:
        p = f'{d}/beauty_{f:04d}.exr'
        if not os.path.exists(p): continue
        ch = read_exr(p, ['C.', 'A.', 'N.', 'D.', 'Combined', 'Albedo', 'Normal', 'Mist', '.Depth.'])
        if any(k.endswith('C.R') for k in ch):                                              # compact file written by compact.py
            g = lambda q, c: np.stack([next(v for k, v in ch.items() if k.endswith(q+'.'+i)) for i in c], -1)
            a = [g('C', 'RGB'), g('A', 'RGB'), g('N', 'XYZ'), g('D', 'Z')[..., 0]]
        else:
            for k in [k for k in ch if 'Specular' in k or 'Denoising Depth' in k]: ch.pop(k)
            a = [pick(ch, 'Combined'), pick(ch, 'Denoising Albedo'), pick(ch, 'Denoising Normal'), distance(next(v for k, v in ch.items() if 'Mist' in k), next(v for k, v in ch.items() if '.Depth.' in k), lens)]
        acc = a if acc is None else [x+y for x, y in zip(acc, a)]; n += 1
    if not n: raise FileNotFoundError(f'frame {f}')
    return [x/n for x in acc], n
def blur(a, s):
    """wide gaussian via area downsample"""
    k = max(1, int(s/3)); h, w = a.shape[:2]
    if k > 1:
        H, W = h//k*k, w//k*k; b = a[:H, :W].reshape(H//k, k, W//k, k, -1).mean((1, 3)); b = ni.gaussian_filter(b, (s/k, s/k, 0), mode='nearest')
        yy = np.clip((np.arange(h)+.5)/k-.5, 0, H//k-1); xx = np.clip((np.arange(w)+.5)/k-.5, 0, W//k-1); y0 = np.floor(yy).astype(int); x0 = np.floor(xx).astype(int); y1 = np.minimum(y0+1, H//k-1); x1 = np.minimum(x0+1, W//k-1); fy = (yy-y0)[:, None, None].astype(np.float32); fx = (xx-x0)[None, :, None].astype(np.float32)
        r = b[y0]*(1-fy) + b[y1]*fy; return r[:, x0]*(1-fx) + r[:, x1]*fx
    return ni.gaussian_filter(a, (s, s, 0), mode='nearest')
G = dict(exposure=1.95, contrast=1.30, pivot=.32, sat=1.06, shadow=(1.0, .985, 1.03), high=(1.085, .990, .915), black=.0, lift=.0045, vig=.46, glow=.09, grain=.0045)
G['burn'] = 1.; G.update(look('grade'))                                 # burn = 0 switches off the shot-specific corner darkening
FPS = json.load(open(ROOT+'/shot.json'))['fps'] if os.path.exists(ROOT+'/shot.json') else 24          # the haze drifts in real seconds
def filmic(x):   # Hable-like shoulder, soft toe
    a, b, c, d, e, f = .22, .30, .10, .20, .01, .30; g = lambda v: (v*(a*v+c*b)+d*e)/(v*(a*v+b)+d*f)-e/f; return g(np.maximum(x, 0)*2.0)/g(11.2)
def _ss(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def grade(x, f, g=G):
    h, w = x.shape[:2]; s = w/1920
    br = np.maximum(x - 1.1, 0); br = br/(1+br*.25); x = x + g['glow']*(blur(br, 5*s)*.9 + blur(br, 18*s)*.7 + blur(br, 60*s)*.5) + .02*blur(np.minimum(x, 4), 90*s)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); u = (xx/w-.5)*2; v = (yy/h-.5)*2; r2 = ((u-.02)/1.0)**2*.92 + (v/1.0)**2*.42; V = 1/(1+g['vig']*r2)**2.6; V = V*(1-.34*g['burn']*_ss(.45, 1.15, -u+.10*v)*_ss(.9, -.6, v*0+v))*(1-.30*g['burn']*_ss(.35, 1.05, u)*_ss(.35, -.75, v)); x = x*V[..., None]*g['exposure'] + g['lift']*np.array([1.0, .94, .95], np.float32)   # dodge/burn like the plate: left roof and upper right fall away
    lum = x @ np.array([.2126, .7152, .0722], np.float32); x = np.maximum(lum[..., None] + (x-lum[..., None])*g['sat'], 0)
    x = g['pivot']*np.power(np.maximum(x, 1e-6)/g['pivot'], g['contrast']); t = np.clip(lum/(lum+.25), 0, 1)[..., None]; x = x*(np.array(g['shadow'], np.float32)*(1-t) + np.array(g['high'], np.float32)*t)
    y = filmic(np.maximum(x-g['black'], 0)); y = np.where(y <= .0031308, 12.92*y, 1.055*np.power(np.maximum(y, 1e-7), 1/2.4)-.055)
    n = np.random.default_rng(f).standard_normal((h, w), np.float32); n = ni.gaussian_filter(n, .45*max(s, 1)**.55, mode='wrap'); n /= n.std()      # grain grows gently with resolution
    l = y.mean(-1); return np.clip(y + (n*g['grain']*(.35+1.2*np.sqrt(np.clip(l*(1-l), 0, 1))))[..., None], 0, 1)
def save16(path, a, bits=16):
    h, w = a.shape[:2]; b = (a*65535+.5).astype(np.uint16) if bits == 16 else (a*255+.5).astype(np.uint8); sp = oiio.ImageSpec(w, h, 3, oiio.UINT16 if bits == 16 else oiio.UINT8); sp.attribute('png:compressionLevel', 3)
    o = oiio.ImageOutput.create(path); t = path+'.tmp.png'; o.open(t, sp); o.write_image(b); o.close(); os.replace(t, path)
def up(a, hw):
    """pixel-centre-correct bilinear enlarge"""
    h, w = a.shape[:2]; H, W = hw; y = np.clip((np.arange(H)+.5)*h/H-.5, 0, h-1); x = np.clip((np.arange(W)+.5)*w/W-.5, 0, w-1); y0 = y.astype(int); x0 = x.astype(int); y1 = np.minimum(y0+1, h-1); x1 = np.minimum(x0+1, w-1)
    fy = (y-y0)[:, None, None].astype(np.float32); fx = (x-x0)[None, :, None].astype(np.float32); r = a[y0]*(1-fy)+a[y1]*fy; return r[:, x0]*(1-fx)+r[:, x1]*fx
if __name__ == '__main__':
    q = argparse.ArgumentParser(); q.add_argument('beauty'); q.add_argument('out'); q.add_argument('--frames', default='120'); q.add_argument('--steam'); q.add_argument('--sun'); q.add_argument('--nohaze', action='store_true'); q.add_argument('--nograde', action='store_true'); q.add_argument('--bits', type=int, default=16); q.add_argument('--force', action='store_true'); q.add_argument('--nodn', action='store_true'); q.add_argument('--nosteam', action='store_true')
    A = q.parse_args(); os.makedirs(A.out, exist_ok=True); r, st = (A.frames.split(':')+['1'])[:2]; r = [int(k) for k in r.split('-')]; C = np.load(ROOT+'/pipeline/cams.npz'); dn = OIDNFast(); sun = atmos.Sun(A.sun) if A.sun and not A.nohaze else None
    for f in range(r[0], r[-1]+1, int(st)):
        p = f'{A.out}/comp_{f:04d}.png'
        if os.path.exists(p) and not A.force: continue
        t = time.time()
        try: (c, al, nr, mi), n = load(A.beauty.split(','), f)
        except FileNotFoundError: continue
        x = c if A.nodn else dn.beauty(np.minimum(c, 60), np.clip(al, 0, 1), nr); t1 = time.time(); del c, al, nr
        if A.steam and not A.nosteam and os.path.exists(f'{A.steam}/steam_{f:04d}.exr'):
            ch = read_exr(f'{A.steam}/steam_{f:04d}.exr'); s = pick(ch, 'Combined'); a = next(v for k, v in ch.items() if 'Combined' in k and k.endswith('.A')); cpu = OIDN(); s4 = cpu.run(np.minimum(s, 20)); al = cpu.run(np.repeat(a[..., None], 3, -1), hdr=False)[..., :1]
            if s4.shape != x.shape:
                s4 = up(s4, x.shape[:2]); al = up(al, x.shape[:2])
            x = x*(1-np.clip(al, 0, 1)) + s4
        if sun: x = atmos.apply(x, mi, C['M'][f], float(C['lens']), sun, f/FPS)
        if not A.nograde: x = grade(x, f)
        else: x = np.clip(x, 0, 1)**(1/2.2)
        save16(p, x, A.bits); print(f'COMP {f} passes={n} denoise {t1-t:.0f}s total {time.time()-t:.0f}s', flush=True)
