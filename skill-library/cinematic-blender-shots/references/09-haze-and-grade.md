# Chapter 9: Haze and grade

**By the end of this chapter you will have put haze, light shafts and a film look on your own frame. You will also know what each step does to the picture, and how to match a look to a reference.**

*Work in `~/my-shot`. Lost on a word? [Glossary](glossary.md). New terminal window? [Paste this first](00-start-here.md#every-new-terminal-window).*

Here is the whole job in one picture. These are eight layers of the same frame, from the raw render to the final.

![Eight layers of one frame: raw render, albedo, normal, distance, denoised, steam, haze alone, final](../media/layers.jpg)

Panels 1 to 4 come out of Blender. Panel 5 is the denoiser's work. Panel 6 is [chapter 8](08-steam.md). Panel 7 is haze, drawn by a small program and not by Blender. Panel 8 is the grade.

The code is in `pipeline/` (`comp.py`, `atmos.py`, `common.py`) and in `render_pass.py`.

## See it on your own frame first

`preview.sh` shows no haze and no grade. This section does.

### See a look quickly: `look_test.sh`

It takes one small frame through the whole chain:

```bash
cd ~/my-shot
./look_test.sh look1 1280 32
```

The words are a name, the width and the samples per pixel. A fourth one picks the frame, and without it you get frame 120. The script builds the scene, writes down the camera, makes a small sun map, renders the frame, adds the haze and the grade, and saves `out/look1.png`. It leaves the steam out. Our [harbour example](../examples/harbour/README.md) takes 24 seconds for all of it.

Now look at the same render with steps missing. No new render is needed, so this takes seconds:

```bash
L=out/look_1280
python3 pipeline/comp.py $L/b out/plain --sun $L/sun --nosteam --nohaze --nograde --frames 120 --bits 8
python3 pipeline/comp.py $L/b out/haze  --sun $L/sun --nosteam --nograde --frames 120 --bits 8
```

And change the look. In `look.json`, set `"dens"` from 0.0009 to 0.0018, which is twice the haze, and regrade the same render:

```bash
KEEP=1 ./look_test.sh look2 1280 32
```

`KEEP=1` keeps the render and repeats only the haze and the grade. Use the same width and frame as before. If you change the camera, the sun or a model, leave `KEEP=1` out.

![Four versions of the starter street: plain render, with haze, with haze and grade, and with twice the haze](../media/ch09_looks.jpg)

Top left is the plain render. Top right has haze: the far blocks turn pale, and the black beyond the buildings is gone. Bottom left is also graded: the brick is warmer, the bright roof has its texture back and the corners fall away. Bottom right has twice the haze. Keep these four open while you read on.

Only want to drive? Jump to [step 7, every dial](#step-7-lookjson-every-dial). Steps 1 to 5 explain the engine, and they will still be here when you get curious.

## The big idea: light the air afterwards

Haze is air that is slightly dirty. It turns distant buildings pale, and where the sun comes between two towers you see a beam of light in it.

Blender can fill the world with thin fog. But then every ray has to ask, at many points along its way, whether that bit of air can see the sun. In a city of tall buildings the answer is a coin toss each time. The result is slow and very noisy. We did not try to fight that.

We asked two questions separately:

1. **Which bits of air can see the sun?** Answered once, with one cheap render from the sun's point of view.
2. **How foggy is the air there, and how much does it add to each pixel?** Answered with a small grid, in plain numpy, after the render.

It takes seconds a frame. It adds no noise. And the beams follow the real buildings, because the real buildings made the shadows.

## Step 1: render what the pipeline needs

A finished render is more than a picture. The file holds several:

- **Colour.** The noisy render. Panel 1.
- **Albedo.** The colour of each surface without any light on it. Panel 2.
- **Normal.** Which way each surface faces, drawn as colours. Panel 3.
- **Distance.** How far away each pixel is. Near is dark, far is bright. Panel 4.

These files are EXR files. They hold real amounts of light, also far above "white".

Our 8K frames came out at 773 MB each. `--compact` keeps only those four pictures and brings a frame down to 296 MB. With 240 frames on one laptop, that decided whether the film would fit.

## Step 2: denoise, with help

![A water tank and roof at actual pixels: 32 samples noisy on the left, denoised on the right](../media/noisy_vs_clean.jpg)

On the left is the render at 32 samples: sand on every flat surface. On the right is the same patch after Intel Open Image Denoise, with every plank and hoop still there.

The planks survive because the denoiser gets two hints: albedo and normal. The albedo says "the colour changes here". The normal says "the surface turns here". So it smooths inside those borders and not across them. Without hints, a denoiser cannot tell a plank from noise.

Three careful things happen on the way (`pipeline/common.py`):

1. **The hints are cleaned first.** They are a little noisy too.
2. **Fireflies are cut down.** A single absurdly bright pixel would turn into a bright smudge, so the colour is limited to 60 first.
3. **The frame is cut into strips, on the graphics chip.** At 8K that took 33 seconds and 3.6 GB, against 154 seconds and 8.5 GB on the processor. The strips overlap and share one exposure, so there are no seams.

If you later decide that 32 samples were not enough, render a second pass with another seed. `comp.py` averages the passes before it denoises.

## Step 3: the sun's shadow map

Which air can see the sun? Stand where the sun is and look.

We render the scene **from the sun**, with parallel rays like sunlight, and save only how far away each pixel is. That picture is called a shadow map. To ask about a point in the city, find its pixel in the map. If something nearer to the sun is stored there, the point is in shadow. That is all.

```bash
./pass.sh cinematic_city.blend sunmap --w 8192 --out render/sun
```

Good to know:

- **Only things that stand still are in it.** Cars and people are hidden, or the haze would flicker as they move. The list is `moving_collections` in `shot.json`.
- **One frame is enough.** Buildings do not move.
- **Where it looks** is the `sunmap` entry in `shot.json`: `{"center": [0, 150, 60], "size": 460}` for the starter street. Put the centre on what the camera sees and make the size, in metres, big enough for every building that could throw a shadow on it. 460 m over 8192 pixels is about 5.6 cm a pixel, finer than haze will ever need.

The haze also needs to know where the camera is on every frame. Run this once, and again whenever the camera changes. `comp.py` stops without it.

```bash
( . ./env.sh; lock; "$BLENDER" -b --factory-startup --python pipeline/cam_export.py )
```

<details><summary>"Is this point lit?", if you want the code (pipeline/atmos.py), laid out for reading</summary>

```python
def lit(s, P, bias=.6):
    q = P @ s.m[:3, :3].T + s.m[:3, 3]                          # the point, seen from the sun
    u = ((q[..., 0]/s.sc + .5)*s.res).astype(np.int32)          # its pixel in the map
    v = ((.5 - q[..., 1]/s.sc)*s.res).astype(np.int32)
    ok = (u >= 0) & (v >= 0) & (u < s.res) & (v < s.res)
    z = np.full(u.shape, 5000., np.float32)                     # outside the map counts as lit
    z[ok] = s.z[v[ok], u[ok]]
    return (-q[..., 2] < z + bias).astype(np.float32)           # 1 = lit, 0 = in shadow
```

The `bias` of 60 cm keeps surfaces from shading themselves.

</details>

## Step 4: the froxel grid

Stand at the camera. What you see is a pyramid: narrow at your eye, wide in the distance. Slice it into 128 sheets from front to back, like a loaf of bread. Cut each sheet into 640 by 268 tiles. Each tile is a little box of air, small near you and huge far away. Such a box is called a **froxel**, and there are about 22 million of them.

In the film the slices run from 105 m to 480 m from the camera, so each is about 2.9 m thick. Anything nearer than 105 m gets no haze.

For each box we ask three things:

1. **Is it in the sun?** Take four points inside it and ask the shadow map. The points are the same in every frame, so nothing shimmers.
2. **How thick is the fog here?**
3. **How much does it hide, and how much light does it send to the camera?**

Then every ray adds up its boxes from front to back, and every pixel gets one sum:

```
final pixel  =  picture x how much light survives  +  glow of the air
```

**Why light shafts appear.** Between two towers the air is in the sun, so its boxes glow. Next to it the air is in shade, and its boxes hardly glow. Side by side, that is a beam. Nobody drew it.

### How thick is the fog?

A base thickness, times three things:

- **Height.** Fog lies low. At 44 m up it is about 43 percent as thick as on the street, and it never falls below a tenth. That is why the street is milky and the roofs are clear.
- **The bank.** A slow ramp that starts thin near the camera and thickens up the avenue. The film also thins it over the near roofs on the right.
- **Clumps.** Soft 3D noise that drifts with the wind, so the air is not perfectly even.

The base is 0.0014 for each metre. Over 300 metres of full fog, about a third of the picture's own light is replaced by haze.

### Looking toward the sun

Air sends most light straight on. So haze glows more when you look toward the sun, as in our shot. The number `g` says how strongly.

One warning for your own shot. If you raise `g`, the glow around the sun rises fast: 3 times at .35, 10 times at .6, 28 times at .75. Divide the haze's `sun` colour by that number, or the fog burns out to white. The formula is `(1 + g) / (1 - g)**2`.

<details><summary>The froxel loop, if you want it (pipeline/atmos.py), laid out for reading</summary>

```python
for k in range(D):                                              # 128 slices, front to back
    for j in range(4):                                          # four points: in the sun?
        S[k] += sun.lit(c + d*(e[k] + dz*(j + jit[j])/4)[..., None])/4
    Q = c + d*(e[k] + dz/2)                                     # middle of each box, in metres
    z = Q[..., 2]
    r = p['floor'] + (1 - p['floor'])*np.exp(-np.maximum(z - p['h0'], 0)/p['hs'])   # height
    q = (Q + np.array([-2.2, 1.1, -.25])*t)/np.array(p.get('cell', [7.5, 7.5, 4.6]))
    n = ...                                                     # drifting clumps, read from 3D noise at q
    b = np.clip((Q[..., 1] - p['y0'])/(p['y1'] - p['y0']), 0, 1)
    bank = p['lo'] + (1 - p['lo'])*b*b*(3 - 2*b)                # thicker up the avenue
    bank = ...                                                  # thinner right of x_clear
    rho[k] = p['dens']*r*bank*np.clip(1 + p['noise']*n, .15, 3)

tau = np.cumsum(rho, 0)*dz                                      # fog passed so far
Tm = np.exp(-tau)                                               # light that survives it
T0 = np.concatenate([np.ones((1, H, W), np.float32), Tm[:-1]])
src = S[..., None]*ph[None, ..., None]*sun_colour + sky_colour  # light each box sends you
I = np.cumsum(src*(rho*dz*T0)[..., None], 0)                    # glow, added front to back
```

`ph` is the effect of looking toward the sun. For each pixel, `apply()` takes the distance from step 5, finds the slice it falls in, and reads `Tm` and `I` there.

</details>

### What this trick cannot do

It is a camera trick, so know its limits:

1. **Reflections get no haze of their own.** A far tower mirrored in a near window looks too clear.
2. **The haze does not dim the sun on the buildings, or spread light into the shade.** In very thick fog the picture stays too contrasty.
3. **Every pixel has one distance.** See-through glass, the edges of leaves and steam get the haze of whatever solid thing is behind them. A plume close to the camera in front of a far street will look too pale.
4. **Light bounces once in the air, and then it stops.** Dense fog needs a brighter `sky` value by hand.

5. **Only the sun and the sky light the air.** Lamps, neon, headlights and screens make no halo and no beam in the fog. The only glow they get is the small `glow` of the grade, which ignores distance. For a night street or a lit interior, use Blender's own fog around the lamps.

In thin city haze none of this shows. For a shot inside thick fog, test Blender's real fog too, and bring patience.

## Step 5: a clean distance layer

The haze needs the distance of every pixel. Blender offers two versions, and each has a flaw:

- The **mist pass** is smooth at edges, but speckled on see-through surfaces.
- The **depth pass** is clean, but jagged at edges.

This is what the speckle did to the haze. Left: the mist pass used raw. Right: the fix.

![The same crop of road before and after the distance fix](../media/mistake_haze_speckle.jpg)

The fix takes the good half of each. Use the smooth one, but never let it leave the range that the clean one has in the same small neighbourhood (7 pixels wide at 8K). A speckle is outside that range, so it is gone. An edge is inside it, so it stays smooth.

## What you are looking through

Before the grade, one idea that saves many wrong decisions.

A render does not hold colours. It holds amounts of light, from nothing up to very large. A screen can only show 0 to 1. Something has to squeeze the one into the other, and it changes how everything looks. It is called a **view transform**.

- `preview.sh` uses AgX, the one built into Blender.
- The film, and `look_test.sh`, use our own curve, in the next section.
- Your reference went through a third one, and nobody will tell you which.

So the same wall looks different in each. **Use previews for shape, placement and comparing one colour with another. Judge final colour only with `look_test.sh`.**

For people with a studio pipeline: shader colours are linear Rec.709, and the final pictures are sRGB. The EXR files are linear and untouched by haze and grade. If you work in ACES or with your own OCIO setup, take those, and do the haze and the grade on your side.

## Step 6: the grade

Grading decides how a picture feels: warm, hard, soft, old. It comes **after** the haze, because the haze is part of the world and the grade is how we look at it.

Eight steps, in this order. The numbers are the film's.

| # | Step | Number | What it does |
|---|---|---|---|
| 1 | **Glow** | `glow` 0.09 | Very bright spots bleed a little into their surroundings, at three sizes, like in a real lens |
| 2 | **Vignette** | `vig` 0.46, `burn` 1 | Darkens the corners. `burn` darkens two more areas, the left roof and the upper right, to match our reference. Set it to 0 for any other shot |
| 3 | **Exposure and lift** | `exposure` 1.95, `lift` 0.0045 | Brightens everything, and keeps the blacks from being pure black |
| 4 | **Saturation** | `sat` 1.06 | Pushes each colour 6 percent away from grey |
| 5 | **Contrast** | `contrast` 1.30, `pivot` 0.32 | Mid-grey stays, darks get darker, lights get lighter |
| 6 | **Split tone** | `shadow` (1.0, .985, 1.03), `high` (1.085, .990, .915) | A hint of blue in the shadows, a hint of orange in the lights. The three numbers multiply red, green and blue |
| 7 | **Film curve** | `black` 0 | Highlights roll off gently, then reach pure white at a scene value of about 1.5. In this scene that is a white wall turned straight at the sun, or a glint on metal |
| 8 | **Grain** | `grain` 0.0045 | A little noise, strongest in the mid-greys |

Two details that a recipe would miss:

- **Sizes grow with the picture.** A glow of 60 pixels at 1920 wide is 240 pixels at 7680, so a small test looks like the final.
- **Grain is made at full size and changes every frame**, as on film. An early version was made small and enlarged, and the grain came out as blocks four pixels wide.

<details><summary>The grade, if you want the code (pipeline/comp.py), laid out for reading</summary>

```python
def filmic(x):                                                     # soft toe, long shoulder
    a, b, c, d, e, f = .22, .30, .10, .20, .01, .30
    g = lambda v: (v*(a*v + c*b) + d*e)/(v*(a*v + b) + d*f) - e/f
    return g(np.maximum(x, 0)*2.0)/g(11.2)

def grade(x, f, g=G):
    h, w = x.shape[:2]; s = w/1920
    br = np.maximum(x - 1.1, 0); br = br/(1 + br*.25)              # 1 glow
    x = x + g['glow']*(blur(br, 5*s)*.9 + blur(br, 18*s)*.7 + blur(br, 60*s)*.5)
    x = x + .02*blur(np.minimum(x, 4), 90*s)
    V = ...                                                        # 2 vignette and corner burn
    x = x*V[..., None]*g['exposure'] + g['lift']*np.array([1.0, .94, .95], np.float32)  # 3
    lum = x @ np.array([.2126, .7152, .0722], np.float32)
    x = np.maximum(lum[..., None] + (x - lum[..., None])*g['sat'], 0)                   # 4
    x = g['pivot']*np.power(np.maximum(x, 1e-6)/g['pivot'], g['contrast'])              # 5
    t = np.clip(lum/(lum + .25), 0, 1)[..., None]
    x = x*(np.array(g['shadow'])*(1 - t) + np.array(g['high'])*t)                       # 6
    y = filmic(np.maximum(x - g['black'], 0))                                           # 7
    y = np.where(y <= .0031308, 12.92*y, 1.055*np.power(np.maximum(y, 1e-7), 1/2.4) - .055)
    n = ...                                                        # 8 grain, seeded by the frame
    l = y.mean(-1)
    grain = n*g['grain']*(.35 + 1.2*np.sqrt(np.clip(l*(1 - l), 0, 1)))
    return np.clip(y + grain[..., None], 0, 1)
```

</details>

### Grading real frames

`look_test.sh` is for trying. For the frames of `render_all.sh`, `follow.sh` runs the whole step by itself, frame by frame, while the render goes on ([chapter 11](11-final-render.md)). To grade one by hand, say what to read and where to write:

```bash
python3 pipeline/comp.py render/beauty_w7680_p0 render/final --sun render/sun --steam render/steam --frames 120
```

Put your own width in the folder name. `--frames` takes one number, a range (`1-240`) or every fourth frame (`1-240:4`). `--nohaze`, `--nograde` and `--nosteam` skip a step, `--nodn` skips the denoiser, and `--force` repeats a frame that already exists.

## Step 7: `look.json`, every dial

Every number above can be changed from one small file, `look.json`. Only the ones you write are changed. Leave one out and you get the film's value. The starter project has this one:

```json
{
  "haze": {"dens": 0.0009, "hs": 44.0, "floor": 0.10, "lo": 0.35, "y0": 100.0, "y1": 330.0,
           "near": 60.0, "far": 520.0, "x_clear": 9999.0},
  "grade": {"exposure": 1.95, "contrast": 1.30, "vig": 0.46, "burn": 0.0, "grain": 0.0045}
}
```

The dials for `grade` are the names in the table of step 6. These are the dials for `haze`:

| You want | Dial | Film | How it behaves |
|---|---|---|---|
| More or less haze | `dens` | 0.0014 | Bigger is foggier. Starter 0.0009, harbour 0.0098 |
| Haze that hugs the ground, or reaches the roofs | `hs`, `h0` | 44, 0 | Metres. Full up to `h0`, then fading over `hs`. Small hugs the ground |
| A little haze even high up | `floor` | 0.10 | The share that is left at any height. Raise it for fog that fills the sky |
| Haze that starts nearer or ends farther | `near`, `far` | 105, 480 | Metres from the camera |
| Haze that builds up along the street | `lo`, `y0`, `y1` | 0.14, -25, 135 | It grows from `lo` at `y0` to full at `y1` |
| No thinning over the right-hand roofs | `x_clear` | 40 | 9999 switches it off. Only the film needs it |
| Stronger or weaker shafts | `sun`, `sky` | (3.35, 3.20, 3.10), (.23, .245, .28) | Red, green and blue: the light in sunny air, and the light in all air |
| More glow toward the sun | `g` | 0.35 | Raise it and you must lower `sun`, or the fog burns out to white ([step 4](#looking-toward-the-sun)) |
| Big banks of fog, or small puffs | `cell`, `noise` | [7.5, 7.5, 4.6], 0.34 | `cell` is the size of one clump step in metres, `noise` is how uneven the air is. Harbour: [24, 24, 7] and 0.8 |

Two more, `W` and `H`, set the number of froxels across the picture, 640 and 268. Beams are as soft as one froxel. 960 and 402 make them crisper, and cost time and memory.

**The haze has its own light.** Its `sun` and `sky` do not follow `shot.json`. When you change the sun there, change the haze too: multiply (3.35, 3.20, 3.10), channel by channel, by your sun's strength x colour, divided by the film's 6.9 x (1, .83, .64). Otherwise you get an orange sun in grey air, and it looks like two different times of day.

After each change, `KEEP=1 ./look_test.sh NAME 1280 32` shows you the result in seconds.

Changed only `look.json`? Then the whole film gets the new look without a new render:

```bash
rm -rf render/final
NO_STEAM=1 ./follow.sh render/beauty_w1280_p0 render/final
python3 verify.py 240 render/final
./encode.sh render/final my_new_look
```

(Leave out `NO_STEAM=1` if your film has steam.)

## How to copy a look from a reference

1. **Get the light right before you touch the grade.** A grade cannot fix a wrong sun ([chapter 3](03-light-from-shadows.md)).
2. **Look for an ungraded version of the reference.** A final grade hides detail in black.
3. **Start from the plain frame** (`--nohaze --nograde`). Are the sunlit surfaces about as bright as in the reference?
4. **Add the haze alone** (`--nograde`). Judge the far buildings, not the near ones. Change `dens` first, then `hs`, then the bank. Check the first, middle and last frame, because the haze changes as the camera moves.
5. **Grade last.** Exposure, then contrast, then the split tone, then vignette and grain.
6. **Change one number at a time.** Crop the same place in both pictures, side by side. Write down what you changed. Expect many rounds.
7. **Look at full size.** Grain and glow do not show in a thumbnail.

Name the difference in one word: too blue, too flat, too milky. Then find the dial that moves it, in step 6 or step 7.

## What goes wrong

| You see | Cause | Fix |
|---|---|---|
| Speckles in the haze on glass and leaves | The raw mist pass | Step 5. `comp.py` does it |
| Too much haze near the camera, too little far away | The bank does not fit your shot | Move `y0` and `y1`, lower `lo`. Our own first version had this fault |
| Fog burns out to white when the sun is ahead | `g` went up and `sun` did not come down | Step 4. Harbour: `g` 0.75, `sun` [.047, .0275, .011], `sky` [.07, .121, .178] |
| Fog as even as a grey filter | The clumps are too small to see | `cell` [24, 24, 7], `noise` 0.8, and a low `hs` (17 in the harbour) |
| Shafts that flicker | Something that moves is in the shadow map | Add its collection to `moving_collections` |
| One frame brighter than its neighbours | A missing pass | `verify.py` finds it ([chapter 12](12-deliver-and-share.md)) |
| Shadows too blue | The sky is too strong or too colourful | [Chapter 3](03-light-from-shadows.md) |
| A render from Blender looks cleaner than the film | It has no haze and no grade | That is correct. They are added here |

## Checklist

- [ ] You have the four pictures: plain, haze, graded, and twice the haze
- [ ] You can explain a light shaft without the word "shaft"
- [ ] You know why a preview is the wrong place to judge final colour
- [ ] Your `look.json` is saved, and you know which dial moves what
- [ ] If the sun is ahead and you raised `g`, you lowered the haze's `sun`, and nothing burns out to white
- [ ] You checked the first, middle and last frame
- [ ] You zoomed into glass and leaves at 100 percent and found no speckles

Next: [Chapter 10, Review](10-review.md)
