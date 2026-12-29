# Chapter 13: Make your own

**By the end of this chapter you will know which dials put the same method on another place, mood or season, and you will have prompts to hand to Claude Code for each phase.**

*Work in `~/my-shot`, or in a new project (below). Lost on a word? [Glossary](glossary.md). New terminal window? [Paste this first](00-start-here.md#every-new-terminal-window).*

![A container harbour at sunrise, seen through low fog: a blue crane, a red ship, stacks of containers and a wet quay](../media/second_shot.jpg)

The evening the film was finished, a fresh Claude made this harbour with the same tools, in 23 minutes.

The method never was about a city. It was: measure the camera and the light, build real parts at real size, light the air afterwards, look at actual pixels, render in a safe order. Every one of those works on a harbour, a canyon or a space station. This chapter shows you where the city hides inside the code, so you can swap it for something else.

## Two ways to start

**With a clip or a still.** Follow the chapters in order: 1 to study it, 2 to find the camera, 3 to find the sun. Your camera, lens and light come from measurement.

**With an idea.** You invent the camera and the light. That is fine, and often easier, but be as careful about it as the measurement would have been. Pick a lens, a height, a sun and a look, write them down in `shot.json`, and check them on grey boxes before you build anything ([chapter 3](03-light-from-shadows.md#put-it-into-your-project)). Wrong light on grey boxes becomes wrong light on every detail you add later.

## Start a project

For a new shot, make a new folder, so that `~/my-shot` stays as it is:

```bash
"$REPO/skill/cinematic-blender-shots/scripts/new_shot.sh" ~/my-harbour
cd ~/my-harbour
python3 lib/textures.py
```

It holds everything the film had: the camera and light code, the 49 materials, the 35 roof props, the render, haze, grade, review and encode tools, and the starter street `example_block`. Two small files steer it: `shot.json` and `look.json`.

### Your first hour

1. Write one sentence: the place, the time of day, what the camera does.
2. Boxes only. Save `greybox.py` from [chapter 3](03-light-from-shadows.md#measure-it), change its boxes to your three biggest things, and set `"modules": ["greybox"]` in `shot.json`.
3. Run `./preview.sh greybox out/g.png --shot 5`. Change `loc` and `look` until you like it. Check `--shot 0` and `--shot 9` too.
4. Pick a sun from the table in [chapter 3](03-light-from-shadows.md#put-it-into-your-project), then run `./look_test.sh g1 1280 32`.
5. Swap the box nearest the camera for a real thing ([chapter 5](05-modelling-detail.md)). Look again. Repeat.
6. Render it with the block from [chapter 0](00-start-here.md#render-it).

Want to see one work first? Paste [the mountain](#a-mountain-to-start-from) below.

## shot.json, field by field

This one file describes your camera, your light and what to build. Here it is, exactly as it ships:

```json
{
  "fps": 24, "frames": 240, "aspect": 2.388,
  "solve": "matchmove/solve.json", "clip_range": [0.0, 9.75], "float": 1.0,
  "camera_keys": [ {"at": 0, "loc": [0, -23, 192], "look": [-14, 206, 0]}, {"at": 1, "loc": [0, 22, 192], "look": [-11, 187, 0]} ], "lens": 32, "ease": false,
  "sun": {"elevation": 27.0, "shadow_direction": -57.5, "strength": 6.9, "color": [1.0, 0.83, 0.64]},
  "sky": {"strength": 0.115, "saturation": 0.52},
  "sunmap": {"center": [0, 150, 60], "size": 460},
  "modules": ["example_block"], "moving_collections": ["traffic", "people"],
  "steam": {"bounces": 12, "glow": 0}
}
```

Units are metres. X is to the right, Y goes away from you, Z is up. The template camera is high up (192 m), near the origin, and looks down and along positive Y.

| Field | What it does |
|---|---|
| `fps`, `frames` | Frames per second and the number of frames. 24 and 240 make 10 seconds. For a 5 second shot write `"frames": 120`. The scripts read it. |
| `aspect` | Width divided by height. 2.388 is wide cinema. The height is worked out from the width you render at, so 7680 gives 3216. |
| `solve` | Path to the camera solve from chapter 2. If the file exists, the camera comes from it. If it does not, the camera comes from `camera_keys`. |
| `clip_range` | Which seconds of the reference clip your 240 frames cover. Only used with a solve. Stay between `t0` and `t1` in `solve.json` (chapter 2). |
| `float` | How much drone float to add. 1.0 adds centimetres of drift and hundredths of a degree of tilt, never shake. 0 is a rail. |
| `camera_keys` | Your hand-made camera, used without a solve. Each key has `at` (0 to 1, the point in the shot), `loc` (where the camera is) and `look` (the point it looks at). |
| `lens` | Focal length in millimetres on a 36 mm sensor. Higher is more zoomed in. Our solved lens was 31.9 mm. |
| `ease` | `true` makes the move start and stop gently. `false` is constant speed. |
| `sun.elevation` | Degrees above the horizon. Ours was 27. |
| `sun.shadow_direction` | The compass direction, in degrees on the ground plane, that shadows fall toward. 0 is toward +X (right), 90 is toward +Y (away). Ours was -57.5. |
| `sun.strength`, `sun.color` | Sun power and its RGB colour. Ours: 6.9 and warm (1, .83, .64). |
| `sky.strength`, `sky.saturation` | The sky's light. Ours: .115 and .52. At full saturation our shadows looked too blue ([chapter 3](03-light-from-shadows.md#why-the-saturation-is-052)). |
| `sunmap` | The patch of ground the haze's shadow map covers: a `center` and a `size` in metres. Make it cover everything the haze must see. |
| `modules` | The asset files to build, in order. Each is `assets/NAME.py` with a `build()` function. |
| `moving_collections` | Collections left out of the sun shadow map, because they move. |
| `steam` | How often light scatters inside steam, and a fake glow. [Chapter 8](08-steam.md#the-black-steam-bug) has the story. |

Two more optional fields are read by the code. `clip` is `[near, far]` for the camera, default `[0.5, 5000]`. `preview_exposure` brightens previews, default `.6`.

### How `camera_keys` really behaves

The code blends between keys with a plain straight line, for both the camera position and the point it looks at. Two keys give a straight move. More keys give a path with corners, and the speed can change suddenly at each key. For a smooth curve, use two keys with `ease: true`, or many keys placed close together.

## look.json, for a new place

[Chapter 9](09-haze-and-grade.md#step-7-lookjson-every-dial) lists every dial. These are the ones that a new place needs first:

1. **`burn` is 0.** It darkens two corners of our film. The template has it off already.
2. **Where the air is.** `near`, `far`, `y0` and `y1` are metres, and they fit a street. Move them to your own distances.
3. **How thick and how high.** `dens` and `hs`. The harbour ended at 0.0098 and 17, the mountain below at 0.00035 and 120.
4. **How big the banks are.** With the default `cell` of [7.5, 7.5, 4.6], thick fog looks as even as a grey filter. [24, 24, 7] with `noise` 0.8 gives banks that you can see.
5. **Is the sun ahead of you?** Then the fog easily burns out to white. The glow toward the sun is multiplied by 3 at `g` .35, by 10 at .6 and by 28 at .75. When you raise `g`, divide the haze's `sun` colour by that number.

6. **The haze has its own light.** Its `sun` and `sky` do not follow `shot.json` ([chapter 9](09-haze-and-grade.md#step-7-lookjson-every-dial) has the sum). A golden sun in grey air looks like two different times of day. At dusk or at night, with no sun in the air, set the haze `sun` to [0, 0, 0].

Do not judge any of this with `preview.sh`, which shows no haze and no grade. `look_test.sh` takes one small frame through the whole chain:

```bash
./look_test.sh look1 1600 32
KEEP=1 ./look_test.sh look2 1600 32
```

Run the first line once. After that, edit `look.json` and run the second: it keeps the render and redoes only the haze and the grade, in seconds. The pictures land in `out/`.

## Add a module

[Chapter 5](05-modelling-detail.md#your-first-module) shows how to write one. For a new subject, remember three things:

- **Keep the name `cinematic_city.blend`** when you assemble, whatever your subject is, because `render_all.sh` opens the file by that name.
- **Borrow.** The film's 15 modules are in `$REPO/source/assets/`. A second, smaller set is the [harbour](../examples/harbour/README.md): cranes, containers, a ship, a quay.
- **Signs need pictures.** Ours were made with a Swift script (`textures/signs/src/make_signs.swift`), which works on a Mac only. On another system, ask Claude to draw them with Python.

## What the kit does not have

The kit grew up in a city. It has brick, stucco, asphalt, rust and water tanks. It has no mountain, no snow and no clouds. Give the missing pieces to your first agents, before anyone builds on top of them:

| You need | Start from |
|---|---|
| Terrain, cliffs, dunes | `MB.grid(...)` with layered noise. A working ridge is below |
| Rock, snow, grass | A new file in `lib/mats/`. Let the slope decide: snow or grass where the ground is level, rock where it is steep |
| Loose rocks, ferns, flowers | 3 or 4 designs, placed with `instances(...)` ([chapter 5](05-modelling-detail.md#instancing-build-once-place-many)) |
| Roof tiles | One tile as a mesh, 3 or 4 variations, instanced in rows |
| Snow, dark timber, lit windows, spruces, chimney smoke | [`examples/village`](../examples/village/README.md): `winter.py`, `forest.py`, `smoke.py` |
| Water, wet ground, painted steel | [`examples/harbour/lib/mats/harbour.py`](../examples/harbour/lib/mats/harbour.py) |
| Clouds | One big see-through card far behind everything, like `shared/examples/village/assets/sky_veil.py` in the [village](../examples/village/README.md). Otherwise plan a clear or hazy sky |
| Windows or signs that glow | A material that gives off light by itself, called **emissive**: `return g.done((.9, .9, .9), .5, emit=(1, .74, .44), emit_s=26)`, in a file of your own in `lib/mats/` ([chapter 6](06-materials.md#your-own-material)) |

### A mountain to start from

![A snowy ridge at low sun, with haze in the valley, made from noise](../media/terrain_start.jpg)

This is 37 lines of code: one file for the shape, one for the material. The idea is the same as for a brick wall, only bigger. Start with large random hills, 620 m apart. Add smaller ones on top, half the size and about half the height, nine times over. Fold each layer so that its middle becomes a sharp ridge. Then paint by slope, because snow slides off a cliff.

It is a start and not a mountain range: no loose rocks, no trees, and soft snow near the camera. It has 1.4 million triangles and builds in about a second.

<details>
<summary>The two files and the settings</summary>

Save this as `assets/ridge.py`:

```python
"""A mountain ridge made from layered noise: the big shapes first, then smaller and smaller ones."""
from lib.core import *


def wave(x, y, size, seed):
    """Smooth random hills, `size` metres apart, 0 to 1."""
    g = rng(('ridge', seed)).random((64, 64)); x, y = x/size, y/size; i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    u, v = x-i, y-j; u, v = u*u*(3-2*u), v*v*(3-2*v); at = lambda a, b: g[a % 64, b % 64]
    return (at(i, j)*(1-u) + at(i+1, j)*u)*(1-v) + (at(i, j+1)*(1-u) + at(i+1, j+1)*u)*v


def height(x, y):
    z, size, tall = 0*x, 620., 300.
    for k in range(9):                                       # 620 m, 310 m, 155 m ... down to 2.4 m
        z = z + tall*(1 - abs(2*wave(x, y, size, k) - 1))**1.6; size, tall = size/2, tall*.46
    return z*np.clip(.2 + (y - 150)/900, .2, 1)              # a low valley near the camera, the peaks behind it


def build():
    c = collection('ridge'); b = MB('ridge')
    for x0, y0, wide, deep, n in ((-500, 150, 1000, 700, 800), (-1500, 850, 3000, 1600, 700)):       # fine cells near the camera, coarse ones far away
        b.grid((x0, y0, -60), (wide, 0, 0), (0, deep, 0), n, int(n*deep/wide), 'rock_snow',
               lambda u, v: np.c_[0*u, 0*u, height(x0 + u*wide, y0 + v*deep)])
    b.obj('ridge', c)
```

Save this as `lib/mats/mountain.py`:

```python
"""Rock on the steep parts, snow on the gentle ones."""
from lib.materials import material
from lib.mats.base import G, F


@material('rock_snow')
def rock_snow(name):
    g = G(name); at = g.geo.outputs['Position']                           # 3D noise, so nothing stretches on a cliff
    big, small = F(g, g.noise(at, 1/60, 6).outputs[0]), F(g, g.noise(at, 1/4, 8).outputs[0])
    level = g.sep(g.geo.outputs['True Normal'])[2]                        # 1 on flat ground, 0 on a cliff
    snow = (level + (big - .5)*.5 + (small - .5)*.3).ss(.66, .76)
    rock = g.ramp(big*.5 + small*.5, [(.3, (.030, .028, .026)), (.7, (.20, .18, .155))])
    return g.done(g.mix(rock, (.78, .80, .84), snow), .8 - snow*.25, normal=g.bump(small*(1 - snow*.8), .6))
```

In `shot.json`, replace the lines with these names:

```json
"camera_keys": [ {"at": 0, "loc": [0, 0, 150], "look": [0, 1000, 120]}, {"at": 1, "loc": [0, 60, 160], "look": [0, 1060, 125]} ], "lens": 28, "ease": true,
"sun": {"elevation": 14.0, "shadow_direction": -30, "strength": 5.5, "color": [1.0, 0.74, 0.48]},
"sky": {"strength": 0.16, "saturation": 0.75},
"sunmap": {"center": [0, 900, 50], "size": 2600},
"modules": ["ridge"], "moving_collections": []
```

And this is the whole `look.json`:

```json
{
  "haze": {"dens": 0.00035, "hs": 120, "floor": 0.35, "lo": 0.3, "y0": 200, "y1": 1200, "near": 100, "far": 2400,
           "x_clear": 9999, "cell": [40, 40, 14], "sun": [1.7, 1.30, 0.92], "sky": [0.20, 0.235, 0.29]},
  "grade": {"exposure": 1.25, "contrast": 1.35, "vig": 0.3, "burn": 0.0, "grain": 0.0045}
}
```

Then:

```bash
./look_test.sh ridge 1600 64
```

The picture above is `out/ridge.png`.

</details>

### Places measured in kilometres

The template's numbers are for a street a few hundred metres long. For a valley, set five things in `shot.json` and `look.json`: `sunmap.size`, the haze's `near` and `far`, and `y0` and `y1`. The ridge above shows all five. Three limits are built into the code:

- **The sun map looks from 900 m away.** A mountain further than that from the map's centre, toward the sun, throws no shadow into the haze. Both numbers are in `render_pass.py`: `d*900` is the distance, `clip_end = 2500` is how far the map sees. We raised them to 2500 and 6000 for the ridge and the picture hardly changed (4 steps out of 255 at most), so look before you worry.
- **The smooth distance layer ends at 600 m.** Further away the haze uses the rougher depth pass, so far edges can look a little jagged in it.
- **Everything beyond 2,000 m gets the haze of 2,000 m.**

## Six starting points

**Numbers 1 and 2 were really built, and their numbers are the ones that worked. Numbers 3 to 6 have never been rendered.** Their numbers are first guesses from how the dials work. Both began as guesses in this list too. The harbour ended with three times the fog and a third of its height, and the village guess gave a flat grey dusk with no sky in the picture. So expect to adjust them on grey boxes, as in chapter 3, before building details. Every camera looks along the +Y axis.

Reminder on the sun: `shadow_direction` is where shadows *fall*. With the camera looking along +Y, a value of -90 throws shadows toward you (the sun is behind the scene, backlit), 90 throws them away (front-lit, shadows hidden), and 0 throws them to the right.

### 1. Foggy harbour at sunrise (built)

The picture at the top of this chapter. All of its code, and the commands to rebuild it, are in [examples/harbour](../examples/harbour/README.md).

- **Light:** elevation 9, shadow direction -100, sun strength 5, colour (1, .66, .36). Sky strength .16, saturation .75.
- **Palette:** blue crane, dark red ship, faded containers, warm fog against cool shade.
- **Build:** a wet quay, two cranes, 1,154 containers in the yard and 249 on the ship (each its own box, so each gets its own `rnd`), a ship, a warehouse roof in front with props from the kit, silos and hills far away in the fog.
- **Materials:** the starter set has no water, wet ground or container paint. Copy them from `examples/harbour/lib/mats/harbour.py`.
- **Haze:** this is the whole shot. `dens` 0.0098, `hs` 17, `floor` 0.3, `lo` 0.2, `y0` 40, `y1` 300, `near` 45, `far` 600, `noise` 0.8, `cell` [24, 24, 7]. The sun is ahead, so `g` is 0.75 and the haze colours are far below the defaults: `sun` (.047, .0275, .011), `sky` (.07, .121, .178).
- **Life:** almost none yet. Only the camera and the roof fans move. Drifting gulls, a sliding crane trolley and rolling trucks ([chapter 7](07-life.md)) are the obvious next step.
- **Camera:** `{"at":0,"loc":[-40,-26,41],"look":[-28,160,16.6]}` to `{"at":1,"loc":[-36,-14,39],"look":[-24,172,16.6]}`, `lens` 26.5, `ease: true`.

### 2. Snowy village at dusk (built)

![A snowy mountain village at dusk, with lit windows and smoke from the chimneys](../media/village.jpg)

All of its code is in [examples/village](../examples/village/README.md).

- **Light:** elevation 3, shadow direction 55, sun strength 7, colour (1, .46, .28). Sky strength .3, saturation 1.1. The blue shadows we avoided in the city are what you want here.
- **The trick:** the village itself must lie in shade, with only one peak still in the sun. So a ridge 330 m high stands 1,500 m away, outside the picture, in the way of the sun. It is the slab from [chapter 3](03-light-from-shadows.md#shadows-from-buildings-you-cannot-see), only bigger.
- **Palette:** blue snow, dark timber, warm windows, one pink peak.
- **Build:** 102 houses and barns from 15 designs, a church, spruce slopes, lanes, fences, lamps. Keep the height of the ground in one function that every module asks (`lib/valley.py`), and nothing floats.
- **Lamps:** 650 to 950 watts each, warm. Daylight exposure swallows anything weaker.
- **Haze:** `dens` 0.0026, `hs` 30, `far` 2000, `cell` [60, 60, 9], `noise` 0.8, `sun` [0, 0, 0], `sky` [.075, .105, .165]. Exposure 1.75.
- **Life:** people on the lanes (the kit's cast wears suits and bare legs too: numbers 1, 4, 6, 9, 11 and 12 are dressed for winter), and smoke from 48 chimneys.
- **Camera:** `[3,-68,31]` looking at `[-4,120,10]`, `lens` 25. The horizon is in the picture. Without it there is no dusk.

### 3. Desert canyon road

- **Light:** elevation 55, shadow direction 20, sun strength 7.5, sky .15, saturation .6. High sun means short, hard shadows.
- **Palette:** ochre, red rock, pale sand, a deep blue sky.
- **Materials:** the kit has no rock and no sand. Start from `rock_snow` above and replace the snow with sand.
- **Build:** layered rock walls (`MB.grid`, with the noise stretched sideways), a two lane road (copy the asphalt and the crosswalk-paint habits from `street.py`), power poles, scrub brush instanced, a roadside station.
- **Haze:** clear. `dens` 0.0004, `hs` 80, `floor` 0.3.
- **Life:** one truck with a dust trail, a hawk, tumbleweed.
- **Camera:** low and fast: `[0,-200,40]` looking at `[0,100,10]`, moving forward. Raise `float` a little for a feel of flight.

### 4. Rainy neon night street

- **Light:** the sun almost off: strength 0.05, elevation -6 if your Blender accepts it, otherwise 0. Sky .02. All the real light comes from signs and car lamps.
- **Palette:** wet black asphalt, magenta and cyan neon, warm shop windows.
- **Build:** a narrow street with glossy asphalt (low roughness, puddles), neon signs as emissive meshes with sign textures, shopfronts, parked cars with headlights.
- **Haze:** the sun shafts disappear at night, so set the haze `sun` to something dark, for example (.1, .1, .12), and `sky` to a dim purple, for example (.05, .04, .09). `dens` 0.003, `hs` 30. This haze cannot see your neon ([chapter 9](09-haze-and-grade.md#what-this-trick-cannot-do), limit 5), so the purple is only an even tint. Raise the grade's `glow` as a first help, and test Blender's own fog before you promise anybody glowing air.
- **Life:** umbrellas, steam from manholes, car lights streaking. Rain streaks are something we did not do, and they need their own solution.
- **Camera:** low and slow: `[0,-90,14]` looking at `[0,30,6]` to `[0,-40,12]`.

### 5. Jungle temple

- **Light:** elevation 40, shadow direction -100, sun strength 6, sky .2, saturation .7 (the green bounce). Keep `sunmap` big enough for every tree that shades the view, because outside it all air counts as sunlit. For crisper shafts through the canopy make the haze grid finer, `"W": 960, "H": 402` in `look.json`.
- **Palette:** moss green, dark stone, shafts of warm gold.
- **Build:** a stepped pyramid from stacked boxes, carved panels, a canopy of trees (extend `trees.py`), vines as tubes, ferns instanced.
- **Materials:** start the stone from `limestone`, darker, and add moss where the surface is level. There is no fern, no vine and no jungle floor in the kit.
- **Haze:** `dens` 0.0025, `hs` 30, `floor` 0.25.
- **Life:** a flock of birds, butterflies, mist over a river.
- **Camera:** a crane move up to the temple: `[0,-100,45]` looking at `[0,20,18]`, moving to `[0,-60,60]`, `ease: true`.

### 6. Space station corridor

- **Light:** no sun and no sky: strength 0 and sky 0.002. The light is emissive strips on the ceiling and floor, and a few glowing panels.
- **Palette:** brushed white and grey panels, a strip of orange, a cold blue glow.
- **Build:** a long corridor from `ring`, `cyl` and `tube` parts, ribs every few metres, pipes, hatch doors, floor grating. Scale is small, so set `lens` to 24 and `clip` to `[0.05, 500]`.
- **Haze:** just a hint of dust. `dens` 0.0003, `near` 2, `far` 80, and set `y0` and `y1` to the corridor's length. The light strips do not light the air here either.
- **Life:** a crew member in a suit, a small drone, blinking panel lights.
- **Camera:** straight down the corridor: `[0,-30,1.7]` looking at `[0,40,1.6]`, moving to `[0,10,1.7]`, with `float` at 0.3.

## Prompts for Claude Code, phase by phase

Start each one with: *Use the cinematic-blender-shots skill.* Fill in the angle brackets. Claude should read the matching chapter before doing the step, and report a failed gate honestly.

1. **Study.** "Study this reference: <path>. Look at start, middle and end at full size. List every object over 30 pixels, say which frame is ungraded, and tell me what you cannot see."
2. **Camera.** "Solve the camera for <clip>. Use `track.py`, `solve.py`, then `level.py` with three vertical edges. Report the error, the vertical agreement and the camera height, and check that grey boxes land on the plate at the start, middle and end." (No clip: "Write `camera_keys` for <the move you want> and check them on grey boxes.")
3. **Sun.** "Find the sun from shadows with `sun.py`, set `shot.json`, and calibrate the sun against the sky on grey boxes so the sunlit to shade ratio matches <the plate or the mood>."
4. **Brief.** "Measure the layout with `rectify.py` and `pick.py`, triangulate the height of every important object at two moments, and write `BRIEF.md` with a table of every building, the material names, the kit API, the preview commands and the budget."
5. **Build.** "Build modules <names> in parallel, about 8 agents at once, one module each, all following `BRIEF.md`. Use `./preview.sh` only, one Blender at a time, 4 to 8 rounds each, looking at every picture. Report known defects honestly."
6. **Steam, haze, grade.** "Add steam, haze and grade on grey boxes while the others model. Haze must sit far away and the blacks must keep detail."
7. **Review.** "Render one true frame at <width>, grade it, cut it into tiles, run four reviewers with the prompt in chapter 10, then fixers who confirm each fault first."
8. **Motion.** "Run `./motion_test.sh`, make the draft, measure brightness steps and frame-to-frame change, and run the shimmer test."
9. **Final render.** "Pack the textures, time one real frame on a quiet machine, tell me the finish time, start `render_all.sh`, and open the first finished frame at 100 percent before leaving it alone."
10. **Deliver.** "Run `verify.py`, encode, and check the delivered file itself. Then build a shareable zip, slim it, hide my paths and test it like a stranger."

## Scale down for a small machine

We did this on a 16 GB laptop without a fan. You can do less and still get the method. In order of what to give up first:

- **Resolution.** Render 1920 or 3840 wide, not 7680. [Chapter 0](00-start-here.md#what-you-need) says how much memory each size wants.
- **Length.** Five seconds is 120 frames, half the render time.
- **Samples and steam.** Fewer samples, and steam at half the resolution, as in the [ten minute version](08-steam.md#your-turn-three-plumes-in-ten-minutes).
- **Agents.** We ran at most 8 at once. Use 3 or 4 and have each build more.
- **Detail budget.** Halve the limits in [the brief](04-the-brief.md#what-goes-into-it): 1 million triangles and 20 seconds a module.
- **Never give up:** the camera and light checks, the one true frame at final size, the first-frame check in chapter 11, and the honest list of defects.

## Scale up for a strong machine

- **More pixels and more samples.** Time one frame first, then choose. At nearly the same cost, more pixels beat more samples ([chapter 11](11-final-render.md#pixels-or-samples) has the pictures), so spend on size first.
- **Extra passes.** `./render_all.sh WIDTH SPP 1` renders a second pass with a different noise seed into its own folder. Run the compositor yourself with both folders, comma separated: `python3 pipeline/comp.py render/beauty_w7680_p0,render/beauty_w7680_p1 render/final --frames 1-240 --sun render/sun --steam render/steam` (leave `--steam` out if you have none). `follow.sh` watches one folder, so it will not do this for you. We did not use extra passes in the film.
- **A graphics card with plenty of memory** keeps the whole scene on the card. Run the same checks.

## Doing it by hand

Everything here is a plain script and a plain file. Nothing needs Claude. You can run the matchmove scripts, write `shot.json`, write each module with the `MB` mesh builder, run `preview.sh`, look at the pictures yourself, and use the review tiles with a friend as your reviewer. You lose the speed of 8 artists at once and the patience of a reviewer who never gets bored, so scale the ambition down. We only built the film with Claude, so we cannot tell you how long it takes by hand.

## Checklist

- [ ] A project made with `new_shot.sh` and a first preview that works
- [ ] `shot.json` filled in: camera, lens, sun, sky, modules, `sunmap`
- [ ] `look.json` has `burn` set to 0 and a haze that suits your place, judged with `look_test.sh`
- [ ] The things the kit does not have are listed, and somebody owns each one
- [ ] Camera and light checked on grey boxes before any detail
- [ ] Your own module added and previewed
- [ ] A scale that fits your machine, and a measured frame time
- [ ] Any recipe numbers treated as guesses until you have seen them

Next: [Chapter 14, Every mistake](14-mistakes.md)
