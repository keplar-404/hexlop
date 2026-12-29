# Chapter 6: Materials

**By the end of this chapter you will have mixed a worn paint of your own and put it on your own roof. You will also know how brick, asphalt and glass are made out of numbers, and why they do not look tiled from the air.**

*Work in `~/my-shot`. Lost on a word? [Glossary](glossary.md). New terminal window? [Paste this first](00-start-here.md#every-new-terminal-window).*

A material answers one question for every point of a surface: what colour is this, how shiny, how bumpy? In this project every answer is computed. There is not one photograph in the city.

![A brick building at actual pixels, with a dark glass tower behind it and cooling towers in front: every window is different, and the brick is never one even red](../media/crop_brick_windows.jpg)

Look at two things in that crop. The brick is never one even red: there are patches, soot and single odd bricks. And no two windows are alike. One shows a curtain, one a blind, one a dim room. The rooms do not exist. By the end of the chapter you will know how both tricks work.

## The plan in one paragraph

Two files do the job. `lib/textures.py` draws 15 pictures with numpy (brick, stucco, roof, asphalt, gravel and so on). We call such a picture a **map**. `lib/mats/base.py` turns maps into materials: it reads a map, picks the colours, adds big soft patches so the repeat never shows, adds streaks and dirt, and reads the random number `rnd` from [chapter 5](05-modelling-detail.md), so that every pier, pane and plank differs a little. It defines the 49 materials of the brief.

## Your own material

Make one before you read about the others. Every file in `lib/mats/` is found by itself, so a new material is a new file. Create `lib/mats/mine.py`:

```python
"""My own materials."""
from lib.materials import material
from lib.mats.base import G


@material('paint_teal_worn')
def teal(name):
    g = G(name)
    R, H, B = g.img('galv', g.uv)                # tone, height and dirt mask of one map
    a = g.grime(3.1)                             # big soft patches, 3.1 m wide
    col = g.ramp(R*.5 + a[0]*.5,
                 [(.2, (.02, .12, .13)), (.8, (.06, .30, .30))])
    dirt = (B*.6 + a[1].ss(.5, .8)*.5).sat()
    col = g.mix(col, (.05, .04, .035), dirt)
    return g.done(col, .45 + B*.3, normal=g.bump(H, .004))
```

To look at it you need something to paint. Create `assets/mat_test.py`:

```python
from lib.core import *


def build():
    c = collection('mat_test')
    b = MB('t')
    for i in range(5):
        b.box((i*2.2, 0, 0), (i*2.2 + 2, 2, 3), 'paint_teal_worn', .03)
    b.cyl((12, 1, 0), (12, 1, 3), 1, 'paint_teal_worn', 24)
    b.obj('t', c)
```

And look:

```bash
cd ~/my-shot
./preview.sh mat_test out/mat.png --look 2,-16,9,6.5,1,1.2 --lens 38 --w 900 --spp 24
```

You should see `unique_tris=324` and five teal boxes and a drum, blotchy, with dark dirt in places.

Read the material line by line. It is the pattern for all the others:

1. `@material('paint_teal_worn')` gives it a name. From now on any module can ask for it.
2. `g.img('galv', g.uv)` reads the map of galvanised steel. One map gives you three numbers at every point: a tone, a height and a dirt mask.
3. `g.grime(3.1)` is a map of soft blotches, spread over the world in squares of 3.1 m.
4. `g.ramp(number, stops)` turns a number into a colour: dark teal at .2, lighter teal at .8.
5. `.ss(.5, .8)` is a soft threshold: 0 below .5, 1 above .8, smooth between. `.sat()` keeps a number between 0 and 1.
6. `g.mix(col, other, dirt)` blends toward brown-black where there is dirt.
7. `g.done(colour, roughness, normal=...)` finishes it. Dirty places are rougher, and the height gives a bump 4 mm deep.

The boxes differ a little because each stands on a different patch of the map. If you want every part to have its own tint, add `(g.r - .5)*.12` to the number inside `g.ramp`. `g.r` is the `rnd` of the part.

**Use it.** In `assets/my_first.py`, paint your cooling tower with it. The kit takes a material name:

```python
    K.put('cooling_tower', c, SPOT @ T(3.5, -1, 24.4), seed=2, mat_case='paint_teal_worn')
```

Look at it from the street's own camera, with `./preview.sh example_block,my_first out/teal.png --shot 5 --w 1400`. One roof in your film now has a colour that nobody else's has.

**If it did not work.** A grey box and a line `[mat] STUB paint_teal_worn` mean the name was not found: check the spelling, and that the file is inside `lib/mats/`. A line `[mats] mine failed: ...` means there is a Python mistake in the file, and tells you which.

## Part 1: how a map is made from numbers

### Three numbers, not a colour

Every map is one PNG. Its red, green and blue channels carry three different things:

| Map | Pixels | Covers | Red | Green | Blue |
|---|---|---|---|---|---|
| brick | 4096 | 5.2 m | tone of each brick | height | 1 on a brick, 0 on mortar |
| roof | 4096 | 10 m | patchy coating | seams, blisters | grime, water rings |
| gravel | 2048 | 2.0 m | tone of each stone | height of each stone | the gaps |
| streaks | 2048 | 8 x 16 m | dark run-off | rust run-off | fine drips |

There is no colour in them. The shader turns the tone into colour, so tan, brown, red and grey brick all share one picture.

"Covers" is the size in metres after which the picture repeats. Check that your details are big enough: 4096 pixels over 5.2 m is about 788 pixels a metre, so a 20 x 6.5 cm brick is 158 x 51 pixels and a mortar joint is about 7.5. Good. Below two or three pixels a joint would be mush.

### Noise that repeats without a seam

Nearly everything starts with a function called `fbm`. It makes soft, cloudy patterns. The idea in four steps:

1. Fill a picture with random static, like an old television with no signal.
2. Split it into waves, from big slow ones to tiny fast ones. The tool for that is the Fourier transform, and numpy has it built in.
3. Turn each wave up or down depending on its size. Keep the big ones and you get clouds. Keep the tiny ones and you get sand.
4. Add the waves up again.

The gift is in step 2: waves that fit exactly into the picture always meet at the edges. So the pattern **repeats without a seam, with no extra work**.

<details><summary>The code, if you want it (lib/textures.py), laid out for reading</summary>

```python
def fbm(n, seed, beta=2.0, lo=1, hi=None, ax=1.0, ay=1.0):
    """Spectral noise, zero mean, unit std. Power ~ f^-beta between lo and hi cycles per tile."""
    w = np.fft.rfft2(rng(seed).standard_normal((n, n), dtype=F32))        # 1 and 2
    fx = np.fft.rfftfreq(n, 1/n)[None]*ax
    fy = np.fft.fftfreq(n, 1/n)[:, None]*ay
    f = np.sqrt(fx*fx + fy*fy)                                            # size of each wave
    hi = n/2 if hi is None else hi
    a = np.where(f > 0, np.maximum(f, .5)**(-beta/2), 0)                  # 3
    a = a*np.exp(-(lo*.6/np.maximum(f, 1e-6))**4)*np.exp(-(f/hi)**2)
    x = np.fft.irfft2((w*a).astype(np.complex64), s=(n, n)).astype(F32)   # 4
    return (x - x.mean())/(x.std() + 1e-9)
```

`beta=2` gives clouds, `beta=.5` gives sand. `lo` and `hi` cut off the biggest and smallest waves. `ax=.03` stretches the pattern into long scratches, like the broom marks in a concrete pavement.

</details>

The other tools in the file are just as small, and all of them repeat without a seam: `cells` (the pattern of cracked mud, or of stones lying side by side), `warp` (marbled swirls), `splat` (blobs), `walks` (crack lines that wander), `sstep` (a soft threshold).

### A whole map: gravel

Gravel shows how the three channels are made together.

1. Scatter 105 x 105 points over 2 m, so one stone about every 1.9 cm.
2. For every pixel, measure the distance to the nearest point and to the second nearest. Take the difference. It is 0 exactly on the border between two stones and grows toward the middle of each one. That is the shape of a pebble, for free.
3. **Height:** that dome, times a random number for each stone.
4. **Tone:** a random grey for each stone, plus a little fine grain.
5. **Gaps:** 1 where the difference is close to 0. Dirt will collect there.

See what one costs, then open `textures/gravel.png`:

```bash
python3 lib/textures.py gravel
```

It looks like green and yellow pebbles in purple putty, because you are looking at tone, height and gaps as if they were red, green and blue. Without a name after it, the same command makes all 15 maps, in about 50 seconds. Every run makes exactly the same files.

### Brick, the important one

A wall of perfect rectangles looks like bathroom tiles. So the brick map breaks its own rules on purpose:

- Bricks are 20 x 6.5 cm with a 9.5 mm joint. Every eighth row is laid end-on, as bricklayers do to tie a wall together.
- Every row is shifted by half a brick, and the lines wander by about a millimetre.
- The edges are nibbled, a few bricks have pits.
- About 7 percent of the bricks are scorched dark, 5 percent are pale. Every brick has its own tone and leans a little.
- The mortar has its own tone, not simply "less brick".

None of these is visible from 150 metres up. All of them together are the difference between brick and wallpaper.

## Part 2: from map to material

### Why you never see the repeat

The brick map repeats every 5.2 m. A 100 m wall shows it about 20 times, and an eye looking down from the air is very good at spotting repeats. Three tricks hide it.

**One: shift by whole bricks.** Each part of the building moves the map by a random whole number of bricks, picked from its `rnd`. Neighbouring piers show different bricks, yet inside a pier the rows still line up.

**Two: big patches in world metres.** The `grime` map is laid over the world in squares of 23 m, 6.3 m and 11 m, each turned to a different angle. These sizes do not fit into each other, so together they do not repeat within anything you can see.

**Three: scatter.** Roofs and pavements are cut into cells, and each cell jumps by a whole number of sheets or slabs. The joints still meet. The stains do not.

### Dirt runs downhill

One function, `weather`, ages every wall in the city. It is a list of stains:

1. soot clouds at two sizes, 23 m and 6.3 m,
2. streaks that run down the wall, from the `streaks` map,
3. a darker bottom five metres, where the street splashes it,
4. pale patches where lime has washed out, and a few rust trails.

Each material says how much of each it wants. Streaks know which way is down, and flat faces get none, because rain does not run along a roof. On stucco they gather under broken coping stones, where a real wall leaks.

<details><summary>The brick shader and the ageing function, if you want them (lib/mats/base.py)</summary>

```python
@material(*BRICKS)
def bricks(name):
    stops, mortar, soot = BRICKS[name]
    g = G(name)
    R, H, B = g.img('brick', g.uvr(.2, .52))              # shifted by whole bricks
    near = g.vmath('DOT_PRODUCT', g.geo.outputs['Incoming'],
                   g.geo.outputs['Normal']).abs().ss(.12, .45)
    if name == 'brick_tan': R = R.max(.36)
    R = g.fmix(.52, R, near*.8 + .2)
    tone = R + (g.r - .5)*.12 + (g.grime(11.0, shift=(.6, .2))[0] - .5)*.22
    col = g.mix(g.scale(g.mix(mortar, mortar, 0.0), R*.9 + .5), g.ramp(tone, stops), B)
    col, d = weather(g, col, soot, .30, .16)
    return g.done(col, .84 + d*.1 - B*.04, normal=g.bump(H, .011, strength=near*.8 + .2))


def weather(g, col, soot=.5, rust=.2, pale=.15, base=True):
    a = g.grime(23.0); b = g.grime(6.3, shift=(.37, .11)); s = g.streak()
    d = (b[1].ss(.50, .86)*.55 + a[1].ss(.46, .80)*.5 + s[0]*.75)*soot
    if base: d = d + (1 - g.P[2].ss(0.0, 5.0))*.25*(1 - g.flat)
    col = g.mix(col, g.mix(col, (*SOOT, 1)[:3], .72), d.sat())
    col = g.scale(col, a[0]*.62 + .69)
    if pale: col = g.mix(col, (.52, .49, .44),
                         (a[2]*.3 + b[0]).ss(.80, 1.05)*pale + s[2].ss(.45, 1.0)*pale*.45)
    if rust: col = g.mix(col, RUST, s[1]*rust)
    return col, d
```

Laid out for reading, with the comments shortened. The line with `near` fixes a fault we saw in the first renders. A wall seen at a very flat angle has rows thinner than a pixel, and the tones of the bricks then smear into streaks that look like wood grain. So the shader fades to the average tone, and flattens the bump, when the view is that flat.

</details>

### The same recipe for the rest

- **Stucco** (6 m): soft patches of old repairs, a lost top coat, a net of fine cracks and 42 long ones.
- **Roof** (10 m): lapped 1 m sheets with tar squeezed out at the laps, 22 patches with smeared edges, water rings, blisters.
- **Asphalt** (8 m, plus a second map of 40 m with trenches and repairs): along each lane the shader paints two smoother, paler wheel tracks and a dark strip of oil between them. No real street is one even grey.
- **Sidewalk** (6.1 m): joints, broom marks, gum and spills. Each slab gets its own tone.

## Glass with rooms that are not there

From the air, windows tell you whether a building is real. A flat dark mirror says no. So our glass shows a room, and the room is a calculation.

**1. Know each pane.** Just before every render, a small function (`tag_panes`) writes onto each glass face where a point sits inside its pane, how big the pane is, and a random number for that pane.

**2. Tilt each pane.** Real panes are never quite flat or quite in line. Each one is turned by a tiny random angle, so the reflection of the sky breaks up from window to window.

**3. Put a room behind it.** Imagine a shoebox behind the pane, 3 m high and about 4 m deep. The shader follows your line of sight through the glass and asks which side of the box it hits first: floor, ceiling, side wall or back wall. That side gives the colour. Because it is worked out from your line of sight, the room **shifts correctly as the camera moves**. This is called parallax. Rooms get darker toward the back, and floors get a few blocks of furniture.

**4. Draw the blinds and switch on some lights.** The pane's random number decides. About half the windows have a blind, at different heights. Some have curtains. About 12 percent of the windows are lit from inside, 5.5 percent on the tower.

No geometry, no lamps, and the room is drawn only where a ray meets glass. It is the cheapest interior decorating there is.

One warning from our own review: the shader can only be as good as what the building lets you see of it. Our tower's concrete ribs were once so deep that they hid their own glass. [Chapter 10](10-review.md) shows the before and after.

## Calibration: match the colours to the reference

A material that looks good alone can look wrong in the scene. Work in this order:

1. **Fix the light first.** A colour tuned under the wrong sun is tuned to the wrong target ([chapter 3](03-light-from-shadows.md) shows how to check).
2. **Compare with an ungraded reference if you can find one.** A final grade hides everything in black, so it cannot tell you the colour of a surface.
3. **Render the same region** with `./preview.sh <module> out/x.png --shot 5 --crop x,y,w,h`. The four numbers are the corner and size of the window, in pixels of your solved clip (without a clip, the picture counts as 1600 wide). Put the two pictures side by side.
4. **Compare relations, not exact values.** Is the brick redder than the stone by as much? Is the roof paler than the road? Look at one sunlit and one shaded patch of each material, and adjust the colours in its ramp. The two pictures were developed differently, so identical numbers would be an accident. [Chapter 9](09-haze-and-grade.md#what-you-are-looking-through) explains why.
5. **Judge the final colour through the film's own look.** `preview.sh` does not have it. `./look_test.sh` does: one small frame with the haze and the grade, also in chapter 9.
6. **Look at actual pixels**, and expect to come back. The review of our finished 8K frame still found sunlit brick that read as varnished plywood.

## What is banned, and why

- **No Bevel or Ambient Occlusion nodes, no displacement.** They cost render time in every frame. Our bevels are real geometry, dark corners come from real light, and small bumps come from the height channel.
- **No photographs.** Nothing needs a licence, and everything rebuilds from nothing.
- **No colour in the maps.** Colour belongs in the shader.
- **No world-space patterns on moving parts.** A map pinned to the world would slide over a turning fan or a driving car. Things that move carry their own coordinates.
- **Do not edit `base.py`.** New materials go into your own file in `lib/mats/`, so that two people never change the same one.

## Checklist

- [ ] You made `paint_teal_worn` (or your own), saw it on the test boxes, and put it on your roof
- [ ] You know that a map carries tone, height and a mask, and that the shader adds the colour
- [ ] You can name three ways to hide a repeat: whole-brick shifts, big patches of sizes that do not fit, and scatter
- [ ] You can explain the fake room to somebody in two sentences
- [ ] The light is right before you judge a material, and you judge final colour with `look_test.sh`

Next: [Chapter 7, Life](07-life.md)
