"""verify.py [FRAME_COUNT] [DIR]. Check every finished frame: present, 8K 16-bit, no damage, steady brightness and smooth frame-to-frame change."""
import sys; sys.path.insert(0,'pipeline'); N=int(sys.argv[1]) if len(sys.argv)>1 else 240; D=sys.argv[2] if len(sys.argv)>2 else 'render/final'
from comp import *
from concurrent.futures import ThreadPoolExecutor
def rd(f):
    p=f'{D}/comp_{f:04d}.png'; i=oiio.ImageInput.open(p)
    if not i: return f,None,None,'unreadable'
    s=i.spec(); a=i.read_image(0,0,0,3,oiio.UINT16); i.close(); bad=''
    if a is None: return f,None,None,'truncated'
    if (s.width,s.height)!=SIZE: bad+=f'size {s.width}x{s.height} '
    if str(s.format)!='uint16': bad+=f'depth {s.format} '
    h,w=s.height//16*16,s.width//16*16; b=a[:h,:w].reshape(h//16,16,w//16,16,3).astype(np.float32).mean((1,3))/65535
    mg=((a[::4,::4,0]>55000)&(a[::4,::4,2]>55000)&(a[::4,::4,1]<15000)).mean()
    if mg>1e-4: bad+=f'magenta {mg:.5f} '
    if (b.max(-1)<1e-4).mean()>.002: bad+='dead black area '
    return f,b,b.mean((0,1)),bad
_i=next((i for i in (oiio.ImageInput.open(f'{D}/comp_{k:04d}.png') for k in range(1,N+1)) if i), None)
if not _i: sys.exit(f'no comp_*.png in {D}')
SIZE=(_i.spec().width,_i.spec().height); _i.close(); print('size',SIZE)
with ThreadPoolExecutor(3) as ex: R=list(ex.map(rd,range(1,N+1)))
bad=[(r[0],r[3]) for r in R if r[3]]; print('frames',len(R),'bad',bad)
if any(r[1] is None or 'size' in r[3] for r in R): sys.exit('Those frames are missing or damaged. Delete them, run ./render_all.sh and ./follow.sh again, then come back')
B=np.stack([r[1] for r in R]); m=np.stack([r[2] for r in R]); d=np.abs(np.diff(B,axis=0)).mean((1,2,3))*255; l=m.mean(1)*255
print('brightness range',l.min().round(2),l.max().round(2),'largest single step',np.abs(np.diff(l)).max().round(3)); print('frame change min/median/max',d.min().round(2),np.median(d).round(2),d.max().round(2),'odd-one-out frames',[int(k+1) for k in np.where(d>np.median(d)*1.6)[0]])
# render-order artefacts: are frames from different batches systematically brighter?
for k,n in ((0,'every 4th +1'),(1,'even'),(2,'+3')): print(n,l[k::4 if k!=1 else 2].mean().round(3))
if bad: sys.exit(1)
