"""compact.py FILE.exr : keep only what the comp needs (noisy colour, albedo, normal, clean distance), half float, about a third of the size"""
import sys
from comp import *
p = sys.argv[1]; d = os.path.dirname(p); f = int(p[-8:-4]); (c, a, n, z), _ = load([d], f)
write_exr(p, {**{'C.'+k: c[..., i] for i, k in enumerate('RGB')}, **{'A.'+k: np.clip(a[..., i], 0, 1) for i, k in enumerate('RGB')}, **{'N.'+k: n[..., i] for i, k in enumerate('XYZ')}, 'D.Z': z}, comp='zip')
open(p[:-4]+'.ok', 'w').close()                                  # tells follow.sh this frame is whole
