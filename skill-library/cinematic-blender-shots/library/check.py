"""Four small checks for your own eyes and your own numbers. Boxes are x,y,width,height in pixels from the top left corner.
  python3 check.py overlay out/boxes.png out/plate.png out/overlay.png      half and half: do the grey boxes sit on the real corners?
  python3 check.py ratio out/grey.png 250,320,80,50 540,345,60,40           how many times brighter the first box is than the second (chapter 3: render with --linear)
  python3 check.py tiles comp_0120.png qa/tiles [4x3]                       pieces that fit a screen at 100 %. Give the same grid to cut the reference to match
  python3 check.py shimmer render/final 900,400 5200,1900 ... [--every 12]  calm 220 px patches, named by their top left corner: what still changes after the camera move is taken out?"""
import sys, os, math, glob, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pipeline'))
from common import oiio
from scipy import ndimage as ni
def load(p):
    b = oiio.ImageBuf(p)
    if b.has_error or not b.spec().width: sys.exit(f'cannot read {p}')
    return b.get_pixels(oiio.FLOAT)[..., :3]
def save(p, a):
    os.makedirs(os.path.dirname(os.path.abspath(p)), exist_ok=True); h, w = a.shape[:2]; o = oiio.ImageOutput.create(p); o.open(p, oiio.ImageSpec(w, h, 3, oiio.UINT8)); o.write_image((np.clip(a, 0, 1)*255+.5).astype(np.uint8)); o.close()
nums = lambda s: [int(k) for k in s.split(',')]
def overlay(render, plate, out):
    a, b = load(render), load(plate); (h, w), (H, W) = a.shape[:2], b.shape[:2]
    if abs(w/h-W/H) > .02: sys.exit(f'different shapes: {w}x{h} and {W}x{H}. Crop the plate the way you cropped the clip for track.py')
    b = np.stack([ni.zoom(b[..., k], (h/H, w/W), order=1, mode='nearest', grid_mode=True) for k in range(3)], -1); save(out, (a+b)/2); print(out)
def ratio(pic, *boxes):
    a = load(pic); a = np.where(a <= .04045, a/12.92, ((a+.055)/1.055)**2.4)          # picture numbers -> amount of light
    m = [a[y:y+h, x:x+w].mean() for x, y, w, h in map(nums, boxes)]; print('light in each box', np.round(m, 4)); print('first / second =', round(float(m[0]/m[1]), 2))
def tiles(pic, out, grid=None):
    a = load(pic); h, w = a.shape[:2]; nx, ny = [int(k) for k in grid.split('x')] if grid else (math.ceil(w/1920), math.ceil(h/1080))
    for r in range(ny):
        for c in range(nx): save(f'{out}/tile_r{r}_c{c}.png', a[r*h//ny:(r+1)*h//ny, c*w//nx:(c+1)*w//nx])
    print(f'{nx*ny} tiles of about {w//nx}x{h//ny} in {out}')
def align(a, b):
    """slide and stretch a until it fits b (a shift first, then a small affine), return the mean change that is left, in 0..255 steps"""
    n = a.shape[0]; win = np.outer(np.hanning(n), np.hanning(n)); C = np.fft.ifft2(np.fft.fft2((a-a.mean())*win)*np.conj(np.fft.fft2((b-b.mean())*win))).real; peaks = np.argwhere((C == ni.maximum_filter(C, 5, mode='wrap')) & (C > .5*C.max())); peaks = sorted(peaks, key=lambda k: -C[tuple(k)])[:5]
    Y, X = np.mgrid[:n, :n].astype(float); B = np.stack([np.ones_like(Y), Y/n-.5, X/n-.5]); m = slice(24, n-24); gy, gx = np.gradient(a)
    take = lambda im, q: ni.map_coordinates(im, [Y+np.tensordot(q[:3], B, 1), X+np.tensordot(q[3:], B, 1)], order=1, mode='nearest')[m, m]
    def fit(d):                                                         # rows of equal windows match at several shifts, so try the best five and keep the one that fits
        q = np.array([d[0], 0, 0, d[1], 0, 0], float)
        for _ in range(12): J = np.concatenate([take(gy, q)*B[:, m, m], take(gx, q)*B[:, m, m]]).reshape(6, -1); q = q-np.linalg.lstsq(J.T, (take(a, q)-b[m, m]).ravel(), rcond=None)[0]
        return np.abs(take(a, q)-b[m, m]).mean()*255
    return min(fit(np.where(d > n/2, d-n, d)) for d in peaks)
def shimmer(folder, *spots):
    s = list(spots); step = int(s.pop(s.index('--every')+1)) if '--every' in s else 12; s = [nums(k) for k in s if k != '--every']; F = sorted(glob.glob(folder+'/comp_*.png')); R = []
    for i in range(0, len(F)-1, step): p, q = (load(k).mean(-1) for k in F[i:i+2]); R.append([align(p[y:y+220, x:x+220], q[y:y+220, x:x+220]) for x, y in s])
    R = np.array(R); med = np.median(R, 0)
    for k, (x, y) in enumerate(s): w = int(R[:, k].argmax()); print(f'patch {x},{y}: usually {med[k]:.2f}, worst {R[w, k]:.2f} at {os.path.basename(F[w*step])}', '  <- look here' if R[w, k] > 2*med[k] or med[k] > 2*np.median(med) else '')
if __name__ == '__main__':
    if len(sys.argv) < 4 or sys.argv[1] not in ('overlay', 'ratio', 'tiles', 'shimmer'): sys.exit(__doc__)
    globals()[sys.argv[1]](*sys.argv[2:])
