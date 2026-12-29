"""Core toolkit: fast numpy mesh builder, instancing, material lookup. 1 unit = 1 metre, +Y = up the avenue, +Z = up."""
import bpy, math, zlib, numpy as np
from mathutils import Matrix, Vector
ROOT = __file__.rsplit('/lib/', 1)[0]

def rng(seed): return np.random.default_rng(zlib.crc32(str(seed).encode()))

# ---------------------------------------------------------------- materials
def mat(name):
    """Material by name. lib/materials.py owns the real shaders; unknown names get a grey stub so modules never crash."""
    m = bpy.data.materials.get(name)
    if m: return m
    try:
        from lib import materials
        m = materials.make(name)
    except Exception as e:
        m = None; print(f'[mat] {name}: {type(e).__name__}: {e}')
    if m is None:
        print(f'[mat] STUB {name}')
        m = bpy.data.materials.new(name); m.use_nodes = True
        c = rng(name).random(3) * .25 + .3
        next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (*c, 1)
    return m

def collection(name, parent=None, hide=False):
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    if hide: return c                       # library collection: never linked, only instanced
    p = parent or bpy.context.scene.collection
    if c.name not in p.children: p.children.link(c)
    return c

# ---------------------------------------------------------------- transforms
def T(x=0, y=0, z=0): return np.array([[1,0,0,x],[0,1,0,y],[0,0,1,z],[0,0,0,1]], float)
def S(x=1, y=None, z=None):
    y = x if y is None else y; z = x if z is None else z
    return np.diag([x, y, z, 1.0])
def R(deg, axis='z'):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a)
    m = np.eye(4); i, j = {'x':(1,2),'y':(2,0),'z':(0,1)}[axis]
    m[i,i]=c; m[i,j]=-s; m[j,i]=s; m[j,j]=c
    return m
def frame(p0, p1, up=(0,0,1)):
    """4x4 whose +Z runs p0->p1 (origin p0), +Y closest to `up`."""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    z = p1 - p0; L = np.linalg.norm(z); z = z / max(L, 1e-9)
    u = np.asarray(up, float)
    if abs(z @ u) / np.linalg.norm(u) > .999: u = np.array([0, 1., 0]) if abs(z[1]) < .9 else np.array([1., 0, 0])
    x = np.cross(u, z); x /= np.linalg.norm(x); y = np.cross(z, x)
    m = np.eye(4); m[:3,0]=x; m[:3,1]=y; m[:3,2]=z; m[:3,3]=p0
    return m, L

# ---------------------------------------------------------------- mesh builder
class MB:
    """Accumulates geometry in numpy blocks, emits ONE mesh. Every part gets metre-scale box-mapped UVs ('UVMap'),
    a per-part random float attribute 'rnd' (0..1) and a material slot by name."""
    def __init__(self, seed='mb'):
        self.b = []; self.r = rng(seed)          # blocks: (V[n,3], F[m,k], mat, uv[m,k,2]|None, rnd, smooth)
    def add(self, V, F, mat, uv=None, rnd=None, smooth=False):
        V = np.asarray(V, float).reshape(-1, 3); F = np.asarray(F, int)
        if F.size == 0: return self
        if F.ndim == 1: F = F[None]
        self.b.append((V, F, mat, uv, self.r.random() if rnd is None else rnd, smooth)); return self
    # --- primitives
    def box(self, lo, hi, mat, bevel=0, m=None, rnd=None, skip=''):
        """Axis box lo..hi (optionally transformed by 4x4 m). bevel = chamfer metres. skip: any of 'xXyYzZ' faces (lower=min side) to omit."""
        lo, hi = np.minimum(lo, hi).astype(float), np.maximum(lo, hi).astype(float)
        if bevel > 0 and (hi - lo).min() > 2.2 * bevel:
            V, F4, F3 = _chamfer(lo, hi, bevel); V = _x(V, m)
            rnd = self.r.random() if rnd is None else rnd
            self.add(V, F4, mat, None, rnd); self.add(V, F3, mat, None, rnd); return self
        V = np.array([[(lo, hi)[(i >> k) & 1][k] for k in range(3)] for i in range(8)])
        F = {'x':(0,4,6,2),'X':(1,3,7,5),'y':(0,1,5,4),'Y':(2,6,7,3),'z':(0,2,3,1),'Z':(4,5,7,6)}
        return self.add(_x(V, m), [f for k, f in F.items() if k not in skip], mat, None, rnd)
    def cbox(self, c, size, mat, bevel=0, rot=0, rnd=None, skip=''):
        """Box by centre + size, rotated `rot` degrees about Z."""
        h = np.asarray(size, float) / 2
        return self.box(-h, h, mat, bevel, T(*c) @ R(rot), rnd, skip)
    def beam(self, p0, p1, w, h, mat, up=(0,0,1), bevel=0, rnd=None):
        m, L = frame(p0, p1, up); return self.box((-w/2,-h/2,0), (w/2,h/2,L), mat, bevel, m, rnd)
    def ibeam(self, p0, p1, w, h, mat, t=.03, up=(0,0,1), rnd=None):
        m, L = frame(p0, p1, up); rnd = self.r.random() if rnd is None else rnd
        for a, b in (((-w/2,h/2-t),(w/2,h/2)), ((-w/2,-h/2),(w/2,-h/2+t)), ((-t/2,-h/2+t),(t/2,h/2-t))):
            self.box((*a,0), (*b,L), mat, 0, m, rnd)
        return self
    def angle(self, p0, p1, w, mat, t=.012, up=(0,0,1), rnd=None):
        """L-section steel angle."""
        m, L = frame(p0, p1, up); rnd = self.r.random() if rnd is None else rnd
        self.box((0,0,0), (w,t,L), mat, 0, m, rnd); return self.box((0,t,0), (t,w,L), mat, 0, m, rnd)
    def cyl(self, p0, p1, r, mat, seg=16, r2=None, caps=True, rnd=None, smooth=True):
        """Cylinder / cone (r2=0 for a point) from p0 to p1."""
        m, L = frame(p0, p1); r2 = r if r2 is None else r2; a = np.arange(seg) * 2*np.pi/seg
        c = np.stack([np.cos(a), np.sin(a)], 1); rnd = self.r.random() if rnd is None else rnd
        V = _x(np.vstack([np.c_[c*r, np.zeros(seg)], np.c_[c*r2, np.full(seg, L)]]), m)
        i = np.arange(seg); j = (i+1) % seg
        u = np.stack([i, i+1, i+1, i], 1) * 2*np.pi*max(r, r2)/seg; sl = math.hypot(L, r-r2)
        v = np.tile([0, 0, sl, sl], (seg, 1))
        self.add(V, np.stack([i, j, j+seg, i+seg], 1), mat, np.stack([u, v], -1), rnd, smooth)
        if caps:
            if r > 1e-6: self.add(V, i[::-1][None], mat, None, rnd)
            if r2 > 1e-6: self.add(V, (i+seg)[None], mat, None, rnd)
        return self
    def ring(self, c, r_out, r_in, h, mat, seg=32, m=None, rnd=None):
        """Flat-topped annulus / pipe wall, base centre c, height h along +Z (optionally pre-transformed by m about c)."""
        a = np.arange(seg)*2*np.pi/seg; k = np.stack([np.cos(a), np.sin(a)], 1); z = np.zeros((seg,1))
        V = np.vstack([np.c_[k*r_out, z], np.c_[k*r_out, z+h], np.c_[k*r_in, z+h], np.c_[k*r_in, z]])
        V = _x(V, T(*c) if m is None else T(*c) @ m); i = np.arange(seg); j = (i+1)%seg; rnd = self.r.random() if rnd is None else rnd
        for q in range(4):
            q2 = (q+1)%4; self.add(V, np.stack([i+q*seg, j+q*seg, j+q2*seg, i+q2*seg], 1), mat, None, rnd, q in (0,2))
        return self
    def tube(self, pts, r, mat, seg=10, bend=None, caps=True, rnd=None):
        """Pipe along a polyline, corners rounded with radius `bend` (default 2.5 r)."""
        P = _round(np.asarray(pts, float), 2.5*r if bend is None else bend); n = len(P)
        d = np.diff(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-12
        t = np.vstack([d[:1], d[:-1]+d[1:], d[-1:]]); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12
        u = np.cross(t[0], [0,0,1.]); u = np.cross(t[0], [1.,0,0]) if np.linalg.norm(u) < .05 else u; U = []
        for k in range(n):
            u = u - t[k]*(u@t[k]); u /= np.linalg.norm(u); U.append(u)
        U = np.array(U); W = np.cross(t, U); a = np.arange(seg)*2*np.pi/seg
        V = (P[:,None] + r*(np.cos(a)[None,:,None]*U[:,None] + np.sin(a)[None,:,None]*W[:,None])).reshape(-1,3)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; i = np.arange(seg); j = (i+1)%seg
        F = np.vstack([np.stack([i+k*seg, j+k*seg, j+(k+1)*seg, i+(k+1)*seg], 1) for k in range(n-1)])
        w = 2*np.pi*r/seg
        uv = np.concatenate([np.stack([np.stack([i*w, (i+1)*w, (i+1)*w, i*w], 1), np.tile([s[k],s[k],s[k+1],s[k+1]], (seg,1))], -1) for k in range(n-1)])
        rnd = self.r.random() if rnd is None else rnd; self.add(V, F, mat, uv, rnd, True)
        if caps: self.add(V, i[::-1][None], mat, None, rnd); self.add(V, (i+(n-1)*seg)[None], mat, None, rnd)
        return self
    def prism(self, poly, z0, z1, mat, top=True, bottom=False, sides=True, top_mat=None, rnd=None):
        """Extrude a CCW 2-D polygon (convex or concave) from z0 to z1."""
        P = np.asarray(poly, float); n = len(P)
        if (P[:,0]*np.roll(P[:,1],-1) - np.roll(P[:,0],-1)*P[:,1]).sum() < 0: P = P[::-1]
        V = np.vstack([np.c_[P, np.full(n, z0)], np.c_[P, np.full(n, z1)]]); i = np.arange(n); j = (i+1)%n
        rnd = self.r.random() if rnd is None else rnd
        if sides: self.add(V, np.stack([i, j, j+n, i+n], 1), mat, None, rnd)
        if top: self.add(V, (i+n)[None], top_mat or mat, None, rnd)
        if bottom: self.add(V, i[::-1][None], mat, None, rnd)
        return self
    def quad(self, a, b, c, d, mat, uv=None, rnd=None):
        """uv: None = metres, or 'unit' to map a..d to (0,0)(1,0)(1,1)(0,1) (signs, screens)."""
        return self.add([a,b,c,d], [0,1,2,3], mat, np.array([[[0,0],[1,0],[1,1],[0,1]]], float) if isinstance(uv, str) else uv, rnd)
    def grid(self, O, U, Vv, nu, nv, mat, fn=None, uv='metre', smooth=True, rnd=None):
        """Grid patch O + u*U + v*V (u,v in 0..1). fn(u,v)->(n,3) offset (displacement, curvature). uv 'unit' or 'metre'."""
        O, U, Vv = (np.asarray(k, float) for k in (O, U, Vv)); u, v = np.meshgrid(np.linspace(0,1,nu+1), np.linspace(0,1,nv+1))
        u, v = u.ravel(), v.ravel(); P = O + u[:,None]*U + v[:,None]*Vv
        if fn is not None: P = P + fn(u, v)
        k = (np.arange(nv)[:,None]*(nu+1) + np.arange(nu)).ravel(); F = np.stack([k, k+1, k+nu+2, k+nu+1], 1)
        s = (1,1) if uv == 'unit' else (np.linalg.norm(U), np.linalg.norm(Vv))
        return self.add(P, F, mat, np.stack([u*s[0], v*s[1]], -1)[F], rnd, smooth)
    # --- combination
    def stamp(self, other, mats, rnd_each=True):
        """Bake copies of another MB at each 4x4 in mats (for <~200 copies; use instances() beyond that)."""
        mats = np.asarray(mats, float); mats = mats[None] if mats.ndim == 2 else mats
        for M in mats:
            k = self.r.random() if rnd_each else 0; flip = np.linalg.det(M[:3,:3]) < 0
            for V, F, mt, uv, rnd, sm in other.b:
                self.b.append((_x(V, M), F[:, ::-1] if flip else F, mt, (uv[:, ::-1] if flip else uv) if uv is not None else None, (rnd+k) % 1, sm))
        return self
    @property
    def ntris(self): return sum(len(F)*(F.shape[1]-2) for _, F, *_ in self.b)
    def mesh(self, name):
        off = 0; Vs=[]; loops=[]; sizes=[]; mi=[]; uvs=[]; rn=[]; sm=[]; slots={}
        for V, F, mt, uv, rnd, smooth in self.b:
            m_, k = F.shape; Vs.append(V); loops.append((F+off).ravel()); sizes.append(np.full(m_, k)); off += len(V)
            mi.append(np.full(m_, slots.setdefault(mt, len(slots)))); uvs.append((_boxuv(V, F) if uv is None else np.asarray(uv, float)).reshape(-1,2))
            rn.append(np.full(m_, rnd)); sm.append(np.full(m_, smooth))
        me = bpy.data.meshes.new(name)
        if not Vs: return me
        V = np.vstack(Vs).astype(np.float32); L = np.concatenate(loops).astype(np.int32); s = np.concatenate(sizes).astype(np.int32)
        me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(len(L)); me.loops.foreach_set('vertex_index', L)
        me.polygons.add(len(s)); me.polygons.foreach_set('loop_start', np.r_[0, np.cumsum(s)[:-1]].astype(np.int32))
        me.update(calc_edges=True)
        for n in slots: me.materials.append(mat(n))
        me.polygons.foreach_set('material_index', np.concatenate(mi).astype(np.int32)); me.polygons.foreach_set('use_smooth', np.concatenate(sm))
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.vstack(uvs).astype(np.float32).ravel())
        me.attributes.new('rnd', 'FLOAT', 'FACE').data.foreach_set('value', np.concatenate(rn).astype(np.float32))
        me.validate(); me.update(); return me
    def obj(self, name, coll=None, matrix=None):
        o = bpy.data.objects.new(name, self.mesh(name)); (coll or bpy.context.scene.collection).objects.link(o)
        if matrix is not None: o.matrix_world = Matrix(np.asarray(matrix).tolist())
        return o

def _x(V, m): return V if m is None else V @ np.asarray(m)[:3,:3].T + np.asarray(m)[:3,3]
def _boxuv(V, F):
    P = V[F]; n = np.cross(P[:,1]-P[:,0], P[:,2]-P[:,0]); k = np.abs(n).argmax(1); out = np.empty((*F.shape, 2))
    for a, (i, j) in enumerate(((1,2),(0,2),(0,1))): out[k==a] = P[k==a][..., [i,j]]
    return out
def _chamfer(lo, hi, b):
    V=[]; idx={}
    for s in range(8):
        for a in range(3):      # vertex on face of axis a at corner s
            p=[0]*3
            for k in range(3):
                hi_=(s>>k)&1; p[k]=(hi[k] if hi_ else lo[k]) + (0 if k==a else (-b if hi_ else b))
            idx[s,a]=len(V); V.append(p)
    V=np.array(V,float); c=(lo+hi)/2; F4=[]; F3=[]
    for a in range(3):
        i,j=[k for k in range(3) if k!=a]
        for sd in (0,1):
            F4.append([idx[(sd<<a)|(p<<i)|(q<<j),a] for p,q in ((0,0),(1,0),(1,1),(0,1))])
        for p in (0,1):
            for q in (0,1):     # edge along axis a, between faces i and j
                s0=(p<<i)|(q<<j); s1=s0|(1<<a); F4.append([idx[s0,i],idx[s1,i],idx[s1,j],idx[s0,j]])
    for s in range(8): F3.append([idx[s,0],idx[s,1],idx[s,2]])
    def fix(F):
        F=np.array(F); P=V[F]; n=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]); w=((P.mean(1)-c)*n).sum(1)<0; F[w]=F[w][:,::-1]; return F
    return V, fix(F4), fix(F3)
def _round(P, b, n=5):
    out=[P[0]]
    for k in range(1,len(P)-1):
        a=P[k-1]-P[k]; c=P[k+1]-P[k]; la,lc=np.linalg.norm(a),np.linalg.norm(c)
        if la<1e-6 or lc<1e-6: continue
        r=min(b,la*.49,lc*.49); p0=P[k]+a/la*r; p1=P[k]+c/lc*r
        if np.linalg.norm(np.cross(a/la,c/lc))<.02: out.append(P[k]); continue
        for t in np.linspace(0,1,n+1): out.append((1-t)**2*p0+2*t*(1-t)*P[k]+t*t*p1)
    return np.array(out+[P[-1]])

# ---------------------------------------------------------------- instancing
def place(source, matrix, coll, name=None):
    """One linked duplicate. source = mesh datablock, or Collection (instanced)."""
    if isinstance(source, bpy.types.Collection):
        o = bpy.data.objects.new(name or source.name, None); o.instance_type='COLLECTION'; o.instance_collection=source; o.empty_display_size=.1
    else: o = bpy.data.objects.new(name or source.name, source)
    coll.objects.link(o); o.matrix_world = Matrix(np.asarray(matrix).tolist()); return o

def instances(name, sources, mats, coll, which=None):
    """Thousands of instances through one geometry-nodes object. sources = list of meshes; mats = [n,4,4]; which = source index per copy."""
    mats = np.asarray(mats, float).reshape(-1,4,4); n=len(mats)
    if n == 0: return None
    which = rng(name).integers(0, len(sources), n) if which is None else np.asarray(which, int)
    lib = collection('_lib_'+name, hide=True)
    for i, m in enumerate(sources):
        o = bpy.data.objects.new(f'{name}_{i:03d}', m); lib.objects.link(o)
    me = bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set('co', mats[:,:3,3].astype(np.float32).ravel())
    sc = np.linalg.norm(mats[:,:3,:3], axis=1); eu=np.array([Matrix((M[:3,:3]/s).tolist()).to_euler()[:] for M,s in zip(mats, sc)])
    for k,t,v in (('i_rot','FLOAT_VECTOR',eu),('i_scl','FLOAT_VECTOR',sc)): me.attributes.new(k,t,'POINT').data.foreach_set('vector', v.astype(np.float32).ravel())
    me.attributes.new('i_idx','INT','POINT').data.foreach_set('value', which.astype(np.int32))
    o = bpy.data.objects.new(name, me); coll.objects.link(o)
    md = o.modifiers.new('inst','NODES'); md.node_group = _inst_tree(name, lib); return o

def _inst_tree(name, lib):
    g = bpy.data.node_groups.new('inst_'+name,'GeometryNodeTree'); N=g.nodes; Lk=g.links.new
    g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    i=N.new('NodeGroupInput'); o=N.new('NodeGroupOutput'); p=N.new('GeometryNodeMeshToPoints'); k=N.new('GeometryNodeInstanceOnPoints')
    c=N.new('GeometryNodeCollectionInfo'); c.inputs['Collection'].default_value=lib; c.inputs['Separate Children'].default_value=True; c.inputs['Reset Children'].default_value=True
    def attr(nm,t):
        a=N.new('GeometryNodeInputNamedAttribute'); a.data_type=t; a.inputs['Name'].default_value=nm; return a.outputs['Attribute']
    e=N.new('FunctionNodeEulerToRotation')
    Lk(i.outputs[0],p.inputs['Mesh']); Lk(p.outputs['Points'],k.inputs['Points']); Lk(c.outputs[0],k.inputs['Instance']); k.inputs['Pick Instance'].default_value=True
    Lk(attr('i_idx','INT'),k.inputs['Instance Index']); Lk(attr('i_rot','FLOAT_VECTOR'),e.inputs[0]); Lk(e.outputs[0],k.inputs['Rotation']); Lk(attr('i_scl','FLOAT_VECTOR'),k.inputs['Scale'])
    Lk(k.outputs[0],o.inputs[0]); return g
