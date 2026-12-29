"""Volumetric haze: single scattering ray-marched on a camera froxel grid with the real sun shadow map. Colours are scene-linear."""
import json, numpy as np
from scipy import ndimage as ni
from common import *
class Sun:
    def __init__(s, d):
        j = json.load(open(d + '/sunmap.json')); s.m = np.linalg.inv(np.array(j['mat'])); s.sc, s.res = j['scale'], j['res']
        z = read_exr(d + '/sunmap.exr', ['Depth', '.Z']); s.z = list(z.values())[0]; s.z = np.where(s.z > 1e5, 5000, s.z)
        s.dir = -np.array(j['mat'])[:3, 2]
    def lit(s, P, bias=.6):
        q = P @ s.m[:3, :3].T + s.m[:3, 3]; u = ((q[..., 0]/s.sc + .5)*s.res).astype(np.int32); v = ((.5 - q[..., 1]/s.sc)*s.res).astype(np.int32)
        ok = (u >= 0) & (v >= 0) & (u < s.res) & (v < s.res); z = np.full(u.shape, 5000., np.float32); z[ok] = s.z[v[ok], u[ok]]; return (-q[..., 2] < z + bias).astype(np.float32)
_N = None
def noise3(n=64, seed=5):
    global _N
    if _N is None:
        r = np.random.default_rng(seed); a = np.zeros((n,)*3, np.float32)
        for o, w in ((8, 1.), (4, .55), (2, .3), (1, .12)): b = ni.gaussian_filter(r.normal(size=(n,)*3).astype(np.float32), o*.8, mode='wrap'); a += w*b/b.std()
        _N = a/a.std()
    return _N
P = dict(dens=.00140, h0=0., hs=44., floor=.10, sun=(3.35, 3.20, 3.10), sky=(.23, .245, .28), g=.35, noise=.34, near=105., far=480., D=128, W=640, H=268, y0=-25., y1=135., lo=.14)
P.update(look('haze'))
def froxels(cam, lens, asp, sun, t, p=P):
    """cam: 4x4 matrix_world. -> (inscatter[D,H,W,3], transmittance[D,H,W]) cumulative to each depth slice; depth = distance along ray"""
    W, H, D = p['W'], p['H'], p['D']; x = ((np.arange(W)+.5)/W - .5)*36/lens; y = (.5 - (np.arange(H)+.5)/H)*36/lens/asp
    d = np.stack([np.broadcast_to(x, (H, W)), np.broadcast_to(y[:, None], (H, W)), np.full((H, W), -1.)], -1); d /= np.linalg.norm(d, axis=-1, keepdims=True); d = d @ cam[:3, :3].T
    e = np.linspace(p['near'], p['far'], D+1); dz = e[1]-e[0]; jit = np.random.default_rng(1).random((4, H, W)) ; S = np.zeros((D, H, W), np.float32); rho = np.zeros_like(S); N = noise3()
    c = cam[:3, 3]
    for k in range(D):
        for j in range(4): S[k] += sun.lit(c + d*(e[k] + dz*(j + jit[j])/4)[..., None])/4
        Q = c + d*(e[k]+dz/2); z = Q[..., 2]; r = p['floor'] + (1-p['floor'])*np.exp(-np.maximum(z-p['h0'], 0)/p['hs'])
        q = (Q + np.array([-2.2, 1.1, -.25])*t)/np.array(p.get('cell', [7.5, 7.5, 4.6])); n = ni.map_coordinates(N, [q[..., i].ravel() % 64 for i in range(3)], order=1, mode='grid-wrap').reshape(H, W)
        b = np.clip((Q[..., 1]-p['y0'])/(p['y1']-p['y0']), 0, 1); bank = p['lo'] + (1-p['lo'])*b*b*(3-2*b); bank = bank*np.where(Q[..., 0] > p.get('x_clear', 40), np.clip(1-(Q[..., 0]-p.get('x_clear', 40))/45, .35, 1), 1)      # haze sits up the avenue, thin over the near roofs
        rho[k] = p['dens']*r*bank*np.clip(1 + p['noise']*n, .15, 3)
    S = ni.gaussian_filter(S, (1.4, 2.6, 2.6)); mu = -(d @ -sun.dir); g = p['g']; ph = (1-g*g)/np.power(1+g*g-2*g*(d @ (-sun.dir))*1., 1.5)
    tau = np.cumsum(rho, 0)*dz; Tm = np.exp(-tau); T0 = np.concatenate([np.ones((1, H, W), np.float32), Tm[:-1]])
    src = S[..., None]*ph[None, ..., None]*np.array(p['sun'], np.float32) + np.array(p['sky'], np.float32); I = np.cumsum(src*(rho*dz*T0)[..., None], 0)
    I = ni.gaussian_filter(I, (0, 1.4, 1.4, 0), mode='nearest'); Tm = ni.gaussian_filter(Tm, (0, 1.4, 1.4), mode='nearest')
    return I.astype(np.float32), Tm.astype(np.float32), e
def apply(img, dist, cam, lens, sun, t, p=P):
    h, w = dist.shape; I, Tm, e = froxels(cam, lens, w/h, sun, t, p); D, H, W = Tm.shape; out = np.empty_like(img)
    fx = (np.arange(w)+.5)/w*W-.5
    for y0 in range(0, h, 256):                                                           # strips keep memory flat at 8K
        y1 = min(h, y0+256); dd = dist[y0:y1]; k = np.clip((dd-e[0])/(e[-1]-e[0])*D - 1, -1, D-1)
        co = np.stack([np.maximum(k, 0), np.broadcast_to(((np.arange(y0, y1)+.5)/h*H-.5)[:, None], dd.shape), np.broadcast_to(fx, dd.shape)]); fade = np.clip(k+1, 0, 1)
        T = 1 + (ni.map_coordinates(Tm, co, order=1, mode='nearest')-1)*fade
        for c in range(3): out[y0:y1, :, c] = img[y0:y1, :, c]*T + ni.map_coordinates(I[..., c], co, order=1, mode='nearest')*fade
    return out
