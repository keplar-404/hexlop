# Chapter 5: Modelling detail

**By the end of this chapter you will have built a brick building with a water tank on its roof and put it into your own film. You will also know how our tanks, terraces and tower were made, and why they survive 8K.**

*Work in `~/my-shot`, the project from [chapter 0](00-start-here.md). Lost on a word? [Glossary](glossary.md). New terminal window? [Paste this first](00-start-here.md#every-new-terminal-window).*

Detail in this project is mostly not a texture painted on a box. It is thousands of separate real parts: a stave, a hoop, a brick pier with a stone cap. This chapter shows how to build things that way without it taking forever, and how to keep the total under control.

![Cedar water tanks seen from above, every stave and hoop a separate part](../media/crop_tanks.jpg)

That is a crop of the finished frame at actual pixels. Every board in those tanks is a real piece of geometry. First you build a small block and stand one of those tanks on it. Then we take the tank apart.

## How small is small? The pixel-size maths

Before you model anything, work out how big one pixel of the final picture is out in the world. There is no point in a bolt smaller than a pixel, and a wall with no piers, sills or joints that stand out will look like plastic when a pixel is 1.5 cm.

```
metres per pixel at distance D  =  D / ( lens / 36 * output width in pixels )
```

The 36 is the width of the camera sensor in millimetres. Our lens is 31.9 mm (the solved value is 31.88) and the final picture is 7680 px wide:

- 31.88 / 36 * 7680 = about 6801
- at 100 m: 100 / 6801 = 0.0147 m, so **1.5 cm**
- at 200 m: 200 / 6801 = 0.0294 m, so **3 cm**

So the brief asked for real geometry down to about 2 to 3 cm on near roofs (70 to 130 m from the camera) and about 5 cm at street level. Detail much smaller than about two pixels blends into a flat tone, and can twinkle when the camera moves. Stop much earlier than that and the place looks like a model. At 4K a pixel is twice as big, so you can relax by a factor of two.

## Your first module

**A module is one Python file in the `assets/` folder with a function called `build()` inside.** You look at it with `preview.sh`. That is all the machinery there is.

Three ideas do the work. You will see each of them in the code:

1. A **mesh builder**, called `MB`. You ask it for boxes, pipes and panes, and it hands Blender one finished mesh.
2. **One call per real part.** Frame, sill and wall are separate calls, so each can look slightly different.
3. **Build once, place many.** We design 6 windows and place 54.

Create `assets/my_first.py` and paste this:

```python
"""My first module: one brick block with instanced windows and a few roof props."""
from lib.core import *
from assets import kit_roof as K

SPOT = T(0, 0, 0)                     # where the block stands


def window(seed):
    b = MB(('win', seed))
    b.box((-.7, -.12, 0), (.7, .02, 1.9), 'metal_dark')                # frame
    b.quad((-.6, -.13, .1), (.6, -.13, .1),
           (.6, -.13, 1.8), (-.6, -.13, 1.8), 'glass_window')          # glass
    b.box((-.85, -.26, -.14), (.85, .02, 0), 'limestone', .02)         # sill
    if seed % 3 == 0:
        b.box((-.35, -.5, .1), (.35, -.12, .55), 'metal_white', .02)   # air conditioner
    return b.mesh(f'win{seed}')


def build():
    c = collection('my_first')

    block = MB('block')
    block.box((-8, -6, 0), (8, 6, 24), 'brick_tan', .05)               # the walls
    block.box((-8.3, -6.3, 24), (8.3, 6.3, 24.4), 'limestone', .02)    # cornice
    block.quad((-8, -6, 24.42), (8, -6, 24.42),
               (8, 6, 24.42), (-8, 6, 24.42), 'roof_silver')           # roof
    block.obj('block', c, SPOT)

    designs = [window(i) for i in range(6)]
    places = []
    for k in range(6):                                                 # six floors
        for x in np.arange(-6.5, 6.6, 3.25):
            places.append(SPOT @ T(x, 6, 3 + 3.5*k) @ R(180))          # the +Y wall
        for y in np.arange(-4.5, 4.6, 3.0):
            places.append(SPOT @ T(-8, y, 3 + 3.5*k) @ R(-90))         # the -X wall
    instances('my_windows', designs, places, c)

    K.put('tank_wood', c, SPOT @ T(-3, 1, 24.4), seed=1)
    K.put('cooling_tower', c, SPOT @ T(3.5, -1, 24.4), seed=2)
    K.put('rtu', c, SPOT @ T(-3.5, -3.5, 24.4), seed=3)
```

Run it:

```bash
cd ~/my-shot
./preview.sh my_first out/my_first.png --look -45,55,42,0,0,12 --lens 40 --w 1000 --spp 24
```

`--look` is a free camera: where it stands (three numbers), then what it looks at (three more). You should see these two lines at the end. Your times will differ, and the first render on a new machine is slower ([chapter 0](00-start-here.md) says why):

```
BUILD 0.6s objects=14 unique_tris=69,270
RENDER 3.0s -> /.../out/my_first.png
```

Open `out/my_first.png`. A brick block floats in the dark: a pale cornice, a silver roof, six rows of windows on two walls, a cedar tank on a rusty steel stand, a white cooling tower with a rail, and a rooftop unit. Some of the windows have a small white air conditioner. It floats because we did not build a ground. We will give it one in a minute.

What the lines do:

- **Units.** 1 unit is 1 metre. +Y runs up the avenue, +Z is up.
- **`T` moves, `R` turns, `@` joins them.** `T(x, y, z)` moves by metres, `R(deg)` turns around the vertical axis. The right-most one happens first: `T(5,0,0) @ R(90)` turns, then moves.
- **`b.box(corner, opposite corner, material, bevel)`.** The fourth value is the bevel, in metres.
- **The window** is built facing -Y, with its back on the wall at y = 0. `R(180)` turns it to face +Y, `R(-90)` turns it to face -X. Those are the two walls this preview camera can see.
- **The roof** sits 2 cm above the cornice. Two surfaces at exactly the same height flicker against each other (this is called z-fighting), so never let them touch.
- **`instances`** gets 6 designs and 54 places and picks a design for each place at random, the same way every time.
- **`K.put`** places a finished prop from the roof kit. `K` is the kit. Its 35 props are listed further down.

**If it did not work.** A line such as `[mat] STUB something` means a material name is misspelled. If the picture is empty, check that `--look` has six numbers and points at the block.

### Put it in your film

So far your building is in a photo studio. Move it onto the street. Change one line in `assets/my_first.py`:

```python
SPOT = T(-29, 183, .15) @ R(180)      # on the empty pavement, left of the avenue
```

The `.15` is the height of the pavement. `R(180)` turns the building round, so that its two walls with windows face the film's camera instead of the preview camera. Every part is placed through `SPOT`, so one line moves the whole building.

Now preview it together with the starter street, through the real camera:

```bash
./preview.sh example_block,my_first out/with_block.png --shot 5
```

Then make it permanent. In `shot.json`, add `"my_first"` to the list of modules and keep what is already there, so that the final render builds yours too:

```json
"modules": ["example_block", "my_cars", "my_first"]
```

(`my_cars` is only there if you added it in chapter 0.)

![The starter street with the new brick block standing on the pavement left of the avenue](../media/ch05_your_block.jpg)

Yours is the small tan building left of the crosswalk. Look at the `BUILD` line: 583,178 triangles, and the street alone was 582,652. **A whole building cost 526 new triangles**: 90 for the walls, cornice and roof, and 436 for the six window designs. The tank, the cooling tower and the roof unit cost nothing, because the street already uses the same ones. Remember that when we get to the triangle budget.

**Where is there room for a second one?** The street in metres: the road runs from x -11 to 11, the left pavement from -48 to -11, the right one from 11 to 80. All of it lies between y 60 and 420, and the crosswalk is at y 180.

**Things to try.** Set the walls' bevel from .05 to 0 and look at the edges. Add `--clay` to a preview to see only form. Put a radio mast on the roof with `K.put('lattice_mast', c, SPOT @ T(5, 3, 24.4))`.

## The one trick: every part carries a random number

Here is the line inside `MB` that does most for realism (`lib/core.py`):

```python
self.b.append((V, F, mat, uv, self.r.random() if rnd is None else rnd, smooth))
```

Every part you add is stored with a fresh random number between 0 and 1, unless you give it one. When the mesh is written, that number is saved on every face of the part, under the name `rnd`.

The shaders read `rnd` ([chapter 6](06-materials.md)). One brick pier gets a slightly different tone from the next. One window has its blind half down. One plank is darker than its neighbour. You get all this by doing nothing more than building each pier, pane and plank with its own call.

**That one habit is most of what people call realism here.** It is also why we build separate parts. One big box has one tone. Seventeen piers have seventeen.

**Part or map?** Model it if it changes the outline, throws a shadow you can see, or sticks out by more than about two pixels: piers, sills, hoops, pipes, lintels. Leave it in the surface map if it lies flat: single bricks in a wall, cracks, stains, mortar. Our brick walls are flat faces with the map from [chapter 6](06-materials.md), and only the window lintels are laid brick by brick.

When you do want parts to match, for example the pieces of one brick pier, make one number and pass it to all of them: `k = b.r.random()`, then `rnd=k`.

**Textures fit by themselves.** For every part, `MB` also works out where the texture goes, in metres. A brick texture drawn for a 5.2 m square lays down bricks of the right size on any wall, and you never think about it.

## Bevels

Real edges are never perfectly sharp. A small bevel (a tiny slope along the edge) catches a thin line of light, and that line tells the eye how big the thing is and what it is made of. Below about one pixel wide it only sparkles in motion, so skip it far away.

`box(..., bevel=.02)` slopes all 12 edges by 2 cm. Two things to know:

- A bevelled box is 44 triangles, a plain one is 12. Bevel what is seen, not what is hidden.
- A box too thin for its bevel simply ignores it: 2 cm needs a box thicker than 4.4 cm.

The film uses bevels of 1 to 4 cm. They are real geometry. Blender also has a Bevel shader node that fakes it, but that costs render time in every frame.

## Instancing: build once, place many

The foreground brick block of the film has 753 windows. They are 14 designs: plain, open, half open, with an air conditioner, with a guard, boarded up. Each design is complete, with a stone sill, a lintel of single bricks, two sashes and glass. Blender stores 14 meshes and a list of 753 places. Such a placed copy is called an **instance**.

That is what `instances(name, designs, places, collection)` does. It makes one point per copy, and a small node graph puts a design on each point.

Why do 14 designs not look like 14 designs? Because the shader adds each copy's own random number to `rnd`. Two copies of the same window still show different blinds and lights.

Instanced in the film: windows, fins, air conditioners, leaves, people, litter, pigeons. Cars and roof props share their meshes in the same spirit.

### What instancing does not give you

- **Variety.** Every copy has exactly the same shape. Variety comes from several designs plus the random number in the shader. Four to fourteen designs were enough for us.
- **Free tracing.** Each copy still costs the renderer a position and a box to look into. Copies that overlap heavily, such as leaves in a tree, are slow to trace, because a ray has to look into many boxes.
- **Safety from a careless click.** Turning copies into real meshes ("make instances real" in Blender) multiplies the memory by the number of copies.

## The mesh builder's parts

Everything in the city is made from `lib/core.py`, which is 249 lines. This is the whole vocabulary:

| Call | Makes |
|---|---|
| `box(lo, hi, mat, bevel)` | A box from corner to corner |
| `cbox(c, size, mat, bevel, rot)` | A box by centre and size, turned about Z |
| `beam(p0, p1, w, h, mat)` | A rectangular bar between two points |
| `ibeam(p0, p1, w, h, mat, t)` | A steel I-section, from three boxes |
| `angle(p0, p1, w, mat, t)` | An L-shaped steel angle |
| `cyl(p0, p1, r, mat, seg, r2)` | A cylinder or cone between two points |
| `ring(c, r_out, r_in, h, mat)` | A pipe wall or a flat washer |
| `tube(pts, r, mat, bend=...)` | A pipe along a list of points, with rounded bends |
| `prism(poly, z0, z1, mat)` | Any flat shape pulled up into a solid |
| `quad(a, b, c, d, mat)` | One flat four-corner face (glass, signs) |
| `grid(O, U, V, nu, nv, mat, fn)` | A patch of many faces you can bend (tarps, curved screens) |
| `stamp(other, mats)` | Copies of another builder, baked in. For fewer than about 200 copies |

`box` has three more options: `m` (a matrix, to turn it), `rnd` (the number above) and `skip`, which leaves out faces nobody will see. `skip='z'` means no bottom.

A material is asked for by name, as text: `'brick_tan'`. If nobody has made it yet, you get a grey stand-in and a `STUB` line, not a crash. Names to try: brick_red, brick_brown, limestone, terracotta, stucco_cream, stucco_grey, roof_tar, roof_gravel, metal_white, metal_rust, paint_red, paint_blue, wood_plank. [All 49 are in the brief](appendix-the-brief.md).

These meshes are made for rendering, not for editing. Parts overlap and are not welded together, so expect trouble if you try to cut holes in them, smooth them with a subdivision modifier or use them for physics.

## The roof kit

`shared/assets/kit_roof.py` holds 35 finished props in 2,400 lines. You use them all the same way:

```python
K.put(kind, collection, matrix, seed=0, **options)
```

The point you give is the middle of the prop's base. Its front faces -Y. Fans come with their rotors already spinning.

- **Tanks:** `tank_wood`, `tank_steel`
- **Fans and cooling:** `fan`, `cooling_tower`, `chiller_bank`, `rtu`, `condenser`, `split_unit`, `window_ac`, `ac_pad`
- **Masts and antennas:** `lattice_mast`, `whips`, `sat_dish`, `tv_aerial`
- **Roof openings:** `skylight_ridge`, `skylight_pyramid`, `hatch`, and the stair house `bulkhead`
- **Vents:** `vent_goose`, `vent_mushroom`, `vent_pipe`, `turbine`, `stack`, `exhaust_hood`, `hvac_duct_stub`
- **Junk:** `pallet`, `bucket_junk`, `plank_pile`, `tarp`, `gas_bottle`, `crates`, `sandbags`, `bird_spikes`, `cable_spool`, `elec_box`

**Reuse seeds, 2 to 4 per kind.** A new seed builds a new mesh. Give every tank its own seed and you pay for every tank.

Things that run from place to place take a list of points instead: `duct_run`, `pipe_run`, `cable_run`, `railing`, `steel_grid`, `truss`, `trestle`, `ladder`, `parapet_cap`, `debris`. The header of the file lists every option and the sizes we measured.

## How the water tank is built

Use the function `tank_wood` as a pattern for anything round and wooden. Its parts, in order:

1. **Steel stand.** Four columns with feet and concrete pads, beams around the edge, X bracing.
2. **Timber joists**, then the tank floor.
3. **Staves.** The boards of the wall. Each is a strip 13.5 cm wide, so a tank of 2.1 m radius has 98 of them. Each sticks out by a random 2.5 mm or so, one in twenty sits 8 mm in, and the ends do not line up: up to 1.5 cm at the bottom and 3 cm at the top. The whole tank narrows to 96.5 percent at the top. The staves alone are about 2,350 triangles.
4. **Hoops.** On a real tank the steel bands sit closer together near the bottom, where the water pushes harder. One line does it: evenly spaced numbers raised to a power above 1 get squeezed toward 0.

   ```python
   g = np.linspace(0, 1, nh)**1.38
   ```

   For a 4 m tank that is 12 hoops, with gaps that grow from 0.13 m at the bottom to 0.44 m at the top. Each hoop is tilted by a tiny random angle, because no hoop on a real tank is perfectly level.
5. **Cone roof.** 14 wedge-shaped sheets that each lift by a few different millimetres, with a vent on top and a hatch.
6. **Ladder** with a safety cage, and **pipes**: a thick central riser, a feed pipe with a valve, an overflow, a thin conduit for the float switch.

One tank is one call: `K.put('tank_wood', c, T(x, y, z), seed=1, r=2.1, h=4.0, leg=2.2)`.

The lesson is not the tank. It is the order of thinking: what is the thing made of, how were the parts put together, and which small things are never perfect?

## How the brick terraces and the tower are built

![The brick block at actual pixels: brick piers with stone caps, terraces with chairs, cables, pipes and rubbish on the roof](../media/crop_brick_roof.jpg)

**The brick block** (`$REPO/source/assets/r1.py`) steps down toward the street. We measured the steps in the reference: terraces at 75 and 84.5 m, main roof at 95.5 m. The heights sit at the top of the file under names, so every part uses the same ones.

Between the terraces stand 17 brick **piers**. One function builds a pier: a foot, a recessed panel, bands of brick, a head that steps outward and a stone cap. All its boxes share one `rnd`, so a pier has one tone, and the next pier has another.

The stone bands and cornices come from one function called `mold()`. You give it the outline of the moulding (the shape you would see if you sawed through it) and a path. It drags the outline along the path, and cuts the result into stones 60 cm long with open joints of 8 mm, each a hair higher or lower than the last. A limestone cap is not one smooth bar. It is a row of stones.

**The tower** (`$REPO/source/assets/tower.py`) is the dark slab on the left, with its concrete fins. A storey is 5.93 m, a window 3.57 m, both measured. Every piece of the front is built once and instanced. Nine fin designs are stacked 18 storeys high on all four sides. Some have a repair patch that stands a few millimetres proud.

Behind the glass, whole office bays are instanced, and a small function decides which bay goes where:

<details><summary>The code, if you want it (shared/assets/tower.py)</summary>

```python
def office_variants(n_col: int, n_var: int, n_lit: int, r: np.random.Generator) -> np.ndarray:
    """Variant per [storey, bay]: lit rooms come in runs along a floor, never the same module next to itself."""
    out = np.zeros((NF, n_col), int)
    for k in range(NF):
        lit_floor = r.random() < .30
        for c in range(n_col):
            pool = np.arange(n_lit) if r.random() < (.72 if lit_floor else .10) else np.arange(n_lit, n_var)
            bad = {out[k, c - 1] if c else -1, out[k - 1, c] if k else -1}
            out[k, c] = r.choice([p for p in pool if p not in bad])
    return out
```

</details>

It reads like a story. About 30 percent of the floors are "lit floors". On those, 72 percent of the bays get a lit room. On the others, only 10 percent do. So lit rooms come in runs along a floor, like an office where one team is working late. And a bay is never the same as the one to its left or the one below, so you never catch a repeat.

## Layering clutter

A roof looks real when it is built in layers, each hiding the mistakes of the one before:

1. **Big forms.** Slab, parapet, walls. Check them against the reference first.
2. **Edges.** Coping stones, cornices, the sloped strip at the foot of a parapet.
3. **Repeats.** Windows and vents.
4. **Props.** Tanks, units, masts, with `K.put`.
5. **Runs.** Pipes, ducts, cables and railings that tie the props together.
6. **Wear.** Last, litter and stains, with `K.debris`.

Random litter looks fake, because real litter is not random. Wind pushes it against the edges. `debris` copies that with one formula: the chance of keeping a piece is `.16 + .84 * exp(-distance to the edge / .7)`. At the parapet almost every piece stays. A metre and a half in, about one in four does.

Give your own roof some. Add this as the last line of `build()`:

```python
    edge = [(-7.5, -5.5), (7.5, -5.5), (7.5, 5.5), (-7.5, 5.5)]
    K.debris(c, [(SPOT @ [x, y, 0, 1])[:2] for x, y in edge], SPOT[2, 3] + 24.43, .8, 'mine')
```

The height is 1 cm above the roof. That is how litter and stains stay clear of z-fighting.

## The triangle budget

The film has 7,496,077 unique triangles, 5,454 objects and 37 images (775 MB in memory). "Unique" counts a mesh once, however often it is placed. By module:

| Module | Triangles | Share |
|---|---|---|
| people | 1,979,842 | 26.4 % |
| tower_roof | 1,150,980 | 15.4 % |
| r2_roof | 871,806 | 11.6 % |
| backdrop | 727,134 | 9.7 % |
| traffic | 582,932 | 7.8 % |
| r1_roof | 499,655 | 6.7 % |
| triple | 356,858 | 4.8 % |
| r1 | 316,412 | 4.2 % |
| mid | 302,370 | 4.0 % |
| tower | 290,392 | 3.9 % |
| street | 181,389 | 2.4 % |
| r2 | 97,836 | 1.3 % |
| signs | 70,283 | 0.9 % |
| trees | 63,980 | 0.9 % |
| casters | 4,196 | 0.1 % |

(The rows add up to 12 less than the total. The missing 12 are the cube in Blender's default scene. The script removes the object, but its mesh is still counted. It follows you everywhere.)

Three lessons:

1. **The crowd is the biggest module, but not because there are 1,311 people.** It is 428 pose meshes: 16 characters, in 26 or more poses each, at about 4,600 triangles a pose. The copies are almost free. Ten times the crowd would need about the same memory for its shapes.
2. **Placed copies tell a different story.** With every copy counted, the renderer sees about **37.9 million triangles in 173,487 placed meshes**. Now the trees are the largest, at 13.3 million. In the table they are the second smallest.
3. **Detail goes where the camera looks.** The roofs together cost more than the buildings under them, because the camera looks down on the roofs. `casters` is a plain slab outside the frame whose only job is to throw a shadow. It costs almost nothing. Nothing is spent where nobody looks.

## Build it twice, get the same thing

Nothing in the city uses the clock or unplanned chance. Every random choice comes from `rng('some text')`: the same text gives the same numbers, on every run. So the whole city rebuilds from nothing in about 90 seconds (textures 50 s, assembly 44 s) to exactly the same 7,496,077 triangles. We tested it.

Why you want this: a reviewer says "the third pier on the south side is wrong". You fix something else first, rebuild, and the third pier is still there, still wrong, still the third. Without it, every fix reshuffles the city and you chase your own tail. Three rules:

- Seed every `MB` and every `rng` with a name that says what it is for, such as `'tower fin 3'`.
- Never use Python's `random`, `time` or `hash()` in a module.
- Do not let the order of a Python set decide anything you can see.

## Checklist

- [ ] You can say how big a pixel is at your nearest and your farthest important object
- [ ] `out/my_first.png` shows a brick block with a tank on it
- [ ] The block stands in your own street, and `my_first` is in the `modules` list of `shot.json`
- [ ] You know why every part is its own call (the `rnd` number)
- [ ] What repeats is instanced, and only what is seen has bevels
- [ ] You reuse 2 to 4 seeds per prop, and `debris` comes last

Next: [Chapter 6, Materials](06-materials.md)
