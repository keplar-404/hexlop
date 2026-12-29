"""blender -b --factory-startup --python pipeline/cam_export.py : per-frame camera matrices (mid-shutter) -> pipeline/cams.npz"""
import bpy, sys, os, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, R)
from lib import shot
o = shot.setup_camera(); M = []
for f in range(0, shot.FRAMES + 2): bpy.context.scene.frame_set(f); M.append(np.array(o.matrix_world))
np.savez(R+'/pipeline/cams.npz', M=np.array(M), lens=o.data.lens)
