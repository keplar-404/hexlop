"""blender -b SRC.blend --python pack.py -- DST.blend : pull every texture inside the file, fail loudly if one is missing"""
import bpy, sys, os
dst = os.path.abspath(sys.argv[-1]); bad = []
for i in bpy.data.images:
    if i.source in ('GENERATED', 'VIEWER') or i.type in ('RENDER_RESULT', 'COMPOSITING'): continue
    p = bpy.path.abspath(i.filepath, library=i.library)
    if not i.packed_file:
        if not os.path.exists(p): bad.append((i.name, p)); continue
        i.pack()
    if not i.size[0]: bad.append((i.name, 'no pixels'))
print('IMAGES', len(bpy.data.images), 'PACKED', sum(bool(i.packed_file) for i in bpy.data.images), 'MISSING', bad); print('FONTS', [f.filepath for f in bpy.data.fonts], 'LIBS', len(bpy.data.libraries), 'SOUNDS', len(bpy.data.sounds), 'TEXTS', [t.name for t in bpy.data.texts])
if bad: sys.exit(5)
bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=dst, compress=False, relative_remap=True); print('SAVED', dst)
