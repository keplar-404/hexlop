"""blender -b --factory-startup --python tools_preview.py -- module[,module2] out.png [options]
Builds assets/<module>.build() and renders it. Options:
  --shot T        through the real shot camera at reference time T (4.0 matches refs/ungraded.png)   [default 4.0]
  --crop x,y,w,h  only that window of the shot, in refs/ungraded.png pixels, rendered at --w width for close inspection
  --look ex,ey,ez,tx,ty,tz [--lens 50]   free camera instead of the shot
  --w 960 --spp 32 --clay  --frame N  --stats
  --linear        no film look, plain sRGB two stops down, so pixel values can be turned back into true light (chapter 3)"""
import bpy, sys, os, math, time, importlib, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import core, shot
a = sys.argv[sys.argv.index('--')+1:]; mods, out = a[0].split(','), os.path.abspath(a[1])
def opt(k, d=None): return a[a.index('--'+k)+1] if '--'+k in a else d
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
t = time.time()
for m in mods: importlib.import_module('assets.'+m).build()
print(f'BUILD {time.time()-t:.1f}s objects={len(bpy.data.objects)} unique_tris={sum(len(m.loops)-2*len(m.polygons) for m in bpy.data.meshes):,}')
W = int(opt('w', 960)); s = shot.setup_render(W, int(opt('spp', 32))); shot.setup_camera(); shot.setup_light()
f = float(opt('frame', shot.ref_frame(float(opt('shot', 4.0))))); s.frame_set(int(f), subframe=f % 1)
if '--look' in a:
    from mathutils import Vector
    v = [float(x) for x in opt('look').split(',')]; c = bpy.data.objects.new('L', bpy.data.cameras.new('L')); s.collection.objects.link(c)
    c.location = v[:3]; c.rotation_euler = (Vector(v[3:])-Vector(v[:3])).to_track_quat('-Z','Y').to_euler(); c.data.lens = float(opt('lens', 50)); c.data.clip_end = 3000; s.camera = c
    s.render.resolution_y = int(W*.62)
elif '--crop' in a:
    x, y, w, h = (float(k) for k in opt('crop').split(','))            # ungraded.png px -> solved-frame px -> camera shift
    U = shot.REF['map']; RW, RH = shot.REF['w'], shot.REF['h']; x0, x1 = (x-U[1])/U[0], (x+w-U[1])/U[0]; y0, y1 = (y-U[3])/U[2], (y+h-U[3])/U[2]
    c = s.camera.data; k = RW/(x1-x0); c.lens *= k; c.shift_x = ((x0+x1)/2-RW/2)/(x1-x0); c.shift_y = -((y0+y1)/2-RH/2)/(x1-x0)
    s.render.resolution_y = int(W*(y1-y0)/(x1-x0))
    if s.render.resolution_y > W:  # blender fits sensor to the long side
        c.sensor_fit = 'HORIZONTAL'
if '--clay' in a:
    m = bpy.data.materials.new('clay'); m.use_nodes = True; next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Base Color'].default_value = (.8,.8,.8,1); s.view_layers[0].material_override = m
if '--linear' in a: s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'; s.view_settings.exposure = -2
s.render.filepath = out; s.render.image_settings.file_format = 'PNG'; t = time.time(); bpy.ops.render.render(write_still=True); print(f'RENDER {time.time()-t:.1f}s -> {out}')
