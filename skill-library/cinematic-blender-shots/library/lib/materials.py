"""Material registry. Shaders live in lib/mats/*.py and register themselves:  @material('name') def f(): return <bpy material>"""
import importlib, pkgutil, bpy
REG = {}; _loaded = False
def material(*names):
    def d(fn):
        for n in names: REG[n] = fn
        return fn
    return d
def make(name):
    global _loaded
    if not _loaded:
        _loaded = True
        from lib import mats
        for m in pkgutil.iter_modules(mats.__path__):
            try: importlib.import_module('lib.mats.' + m.name)
            except Exception as e: print(f'[mats] {m.name} failed: {type(e).__name__}: {e}')
    fn = REG.get(name)
    if fn is None: return None
    m = fn(name) if fn.__code__.co_argcount else fn()
    m.name = name; return m
