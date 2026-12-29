# Chapter 3: Light from shadows

**By the end of this chapter you will have the sun and the sky of your shot, measured from the picture: where the sun stands, how high, and how dark its shadows should be.**

*Lost on a word? [Glossary](glossary.md). New terminal window? [Paste this first](00-start-here.md#every-new-terminal-window).*

Chapter 2 gave you the camera. Light comes next, before any detail, because detail painted under the wrong light looks wrong however good it is. The good news: the sun signed the footage. It wrote its position down in shadows, and you only have to read them.

## Every person is a sundial

A person standing on a pavement is a stick about 1.75 metres tall. Mark their feet, mark the tip of their shadow, and you know two things.

1. **Direction.** The line from the feet to the tip points straight away from the sun.
2. **Height.** The lower the sun, the longer the shadow. `elevation = atan(height / shadow length)`, where `atan` turns "so much up over so much along" into an angle.

Our people threw shadows about 3.6 m long. 1.75 / 3.6 is 0.486, and `atan` makes that 26 degrees above the horizon. A low sun.

![Six shadows measured from feet (green) to tip (yellow) on the plaza](../media/shadows_measured.jpg)

Six people on our plaza. The red lines run almost side by side, as they should: sunlight is parallel. If yours fan out, one of them is drawn to the wrong shadow.

**Good readings:**

- Feet and tip on the same flat ground. A shadow that climbs a kerb or a wall is not a true length.
- People who stand straight, alone, and clearly attached to their own shadow.
- Five or more. One person is a guess, the middle value of six is a measurement.
- The biggest picture you have. In our 4K still, people are 2.4 times larger than in the clip.
- On wet ground, not the reflection. A reflection hangs straight down, the shadow runs off at an angle. Done right, it works: two workers on the wet quay of our [harbour](../examples/harbour/README.md) gave -99.8 and 8.5 degrees, and the truth was -100 and 9.

## The script that does it (`sun.py`)

Work in the same folder as chapter 2, with the same `$S` for the still. Use the magnifier to read feet and tips:

```bash
cd ~/my-shot/matchmove
S="$REPO/media/practice_frame_5s_4k.jpg"
python3 zoom.py "$S" --t 0 --width 0 --box 1760,1060,140,220 --scale 5 --out shadows.png
```

Then give the script one `--shadow` for each person: feet x, feet y, tip x, tip y. These are our six:

```bash
python3 sun.py solve.json --t 5 --pxscale 2.4 \
  --shadow 1835.5,1233,1856.5,1262 --shadow 1807,1208,1829.5,1239 \
  --shadow 1798.5,1213,1824.5,1242 --shadow 1784.5,1158,1805.5,1186.5 \
  --shadow 1767,1106,1790.5,1134 --shadow 1800,1088,1820.5,1115
```

`--t 5` is the moment of the picture, because the camera moves. `--pxscale 2.4` is there because we read the pixels in a picture 2.4 times bigger than the one we solved. Forget it, and the answer is nonsense.

Why not just measure the lines in the picture? Because of perspective. The same shadow looks long up close and short far away. So the script uses the solved camera to find where the feet and the tip really are on the ground, in metres, and measures there. Then it takes the middle value of all six.

```text
SHADOWS FALL TOWARD -56.7 deg in XY, SUN ELEVATION 29.3 deg
```

| | Six people | Truth |
|---|---|---|
| Shadows fall toward | -56.7 degrees | -57.5 degrees |
| Height of the sun | 29.3 degrees | 27.0 degrees |

The direction is less than a degree off. The height is 2.3 degrees off, because it leans on every person being exactly 1.75 m tall, and on the soft tips of short shadows.

So use a second kind of evidence. On the real shot we also measured the long straight shadows that buildings throw across the plaza. A pixel of error hardly matters on a line that long. That gave the final values, -57.5 and 27. A lamp post or a building of known height works as well: tell the script with `--height`.

## Put it into your project

Two lines of `shot.json` hold all of it:

```json
  "sun": {"elevation": 27.0, "shadow_direction": -57.5, "strength": 6.9, "color": [1.0, 0.83, 0.64]},
  "sky": {"strength": 0.115, "saturation": 0.52},
```

(Did you play with the dials in [chapter 0](00-start-here.md#turn-three-dials)? Keep a copy of that `shot.json`, then put these two lines back. The tests below expect them, and the starter camera or the solved one.)

`shadow_direction` is an angle on the map. 0 means shadows fall to the right (+x), 90 means away from you (+y), -90 means toward you. Ours fall to the right and toward the camera.

Say in one sentence which faces are lit, and write it into your notes. Ours: "walls that face left and away are in the sun, walls that face right and toward the camera are in shade." It tells everybody who builds something which side to make beautiful.

**No clip?** Then choose a sun. Its height is the mood:

| Sun above the horizon | A shadow is | Feels like |
|---|---|---|
| 5 degrees | 11 times as long as the thing is tall | The last minutes of the day |
| 10 degrees | 6 times | Golden hour |
| 27 degrees (ours) | 2 times | A winter noon, or late afternoon |
| 45 degrees | as long | Plain daytime |
| 60 degrees | half as long | Midday, and not kind to anyone |

## How big is the sun?

The sun is not a point. It is a disc about 0.53 degrees wide, and that is why real shadows have soft edges, softer the farther the light travels. A sun with no size makes razor-sharp shadows, and they look like a computer made them. Our lamp has the real size.

The blur is about 0.009 times the distance the light travels from the edge to the ground. With the sun at 27 degrees, that distance is 2.2 times the height. So a railing one metre up gets an edge about 2 cm soft. A roof edge 50 m up gets about 1 metre, and more than 2 metres where the shadow stretches away from the sun. There is nothing to paint. The lamp does it.

## The sky is the other light

If the sun were the only light, every shadow would be black. Real shade is lit by the sky, and by light that bounces off sunny walls. Blender works out the bouncing by itself. The sky you have to give it.

We use Blender's own sky model, turned so that its bright side matches our sun. We switch off the little sun that is painted into it, because we already have a lamp, and two suns cast two shadows.

### Why the saturation is 0.52

`saturation` turns the sky's colour down to about half. Why?

Shade under a blue sky really is bluer than sunlight. But at full colour, ours was bluer than the reference, because a camera and a grade always pull some of that blue back. We have no camera, so halving the sky's colour is our stand-in for its white balance. It is a choice of look, not a law of nature.

Keep some of the blue. Warm sun against cool shade is what makes a picture feel like low sun. In our finished frame the shaded steel tank on the left measures 54 red, 58 green and 64 blue: cool, not blue.

## The most important number: how much darker is shade?

Direction, height and colour can all be right, and the picture still looks wrong. Then it is usually this: the **ratio** between sun and shade. Shade too bright looks flat and overcast. Shade too dark looks harsh and cheap.

Photographers count it in stops. One stop is twice the light, two stops are four times.

| That evening | Sun | Sky | Shade is darker by | In stops |
|---|---|---|---|---|
| Our first guess | 5.2 | 0.55 | about 2.6 times | 1.4 |
| Corrected at 19:00 | 6.6 | 0.17 | about 7 times, like the reference | 2.8 |

We found this on plain grey boxes, **before anybody had judged a single material**, and that order is the lesson. Judge a brick under the wrong light and you will repaint the brick. Fix the light later, and you paint it again.

Do not copy our 7. It was a reading made that evening, and the test below does not reproduce it: on the grey boxes of the same city it gives 2.7 to 4.3, depending on the spot. Trust the method, not the number. Measure your own.

### Measure it

**In the reference,** find one flat surface that lies partly in the sun and partly in shade: the same pavement, the same roof. Then only the light differs. Use an ungraded picture if you have one ([chapter 1](01-study-the-reference.md#step-6-look-for-the-ungraded-and-the-clay-versions)), because the grade changes exactly what you want to measure.

**In your scene,** put up grey boxes. Save this as `assets/greybox.py`:

```python
from lib.core import *
def build():
    c = collection('greybox'); b = MB('grey')
    b.box((-120, 60, -.4), (120, 420, 0), 'grey_test')                  # ground
    b.box((-20, 150, 0), (20, 190, 60), 'grey_test')                    # a block that throws a long shadow
    b.obj('greybox', c)
```

Render it, then compare a box of pixels in the sun with one in the shade. A box is left, top, width and height:

```bash
cd ~/my-shot
./preview.sh greybox out/grey.png --shot 5 --linear
python3 check.py ratio out/grey.png 250,320,80,50 540,345,60,40
```

It prints `first / second = 3.82`, give or take a hundredth: the sunny ground gets 3.82 times as much light.

`--linear` matters. A normal preview goes through a film look that squeezes the bright parts. The same scene read 1.97 that way. With `--linear` the numbers are honest, and the picture is dark and ugly. It is for measuring.

**Your reference is not linear.** Even an ungraded frame has been through a film look: Blender's AgX or Filmic, or the camera's own curve. That look shrinks the ratio. Our box with the sky at 0.06 is 5.97 in true light and reads only 3.22 in a normal preview. Match a plate's 3.22 with a `--linear` render and your sky comes out more than twice too strong, which is exactly the flat shade this chapter warns about. (The first version of this page told you to do that.)

So compare like with like:

1. Run `check.py ratio` on the reference, with boxes of your own. Pick a patch near the camera, because haze lightens far shade and previews have no haze.
2. Render the grey boxes **without** `--linear`.
3. Set `preview_exposure` in `shot.json` (it is .6 if you do not write it) until the sunny patch is as bright as in the reference.
4. Change the sky until the shaded patch is too.

Use `--linear` only to know the true ratio, or if your reference is a linear EXR file.

### Fix it with one sum

You could turn the sky up and down and look each time. There is a shorter way.

The sunny patch gets sun **and** sky. The shaded patch gets only sky. So the ratio minus 1 is simply sun over sky, and you can jump almost straight to the answer:

```text
new sky = old sky x (ratio now - 1) / (ratio wanted - 1)
```

The sum works with true ratios, so with `--linear`. Say you want 6. Our test scene reads 3.82 with the sky at 0.115. So the new sky is 0.115 x 2.82 / 5 = 0.065. We rendered that and got 5.63. Close, but not there, because light that bounces off the ground fills the shade a little. Use the sum once more: 0.065 x 4.63 / 5 = 0.06. That gave 5.97. Two rounds, a few seconds each.

![The same grey block under three skies. The weaker the sky, the darker the shade](../media/shade_ratio.jpg)

One warning. This block stands alone on an empty plain, so its shadow sees nearly the whole sky. In a real street the walls hide most of it. So put the grey boxes where your real buildings are, and read **the same two spots** in the reference and in the render.

When the ratio fits, set the overall brightness with `exposure` in `look.json` and not with the lamps. The haze and the bright signs have their own light and do not follow them. Only then start to judge materials.

**What goes wrong:**

| You see | Reason |
|---|---|
| Flat, grey shade | The sky is too strong |
| Blue shade | The sky has too much colour. Start at 0.52 |
| Black shade | The sky is too weak, or there is nothing nearby to bounce light |
| Two readings exactly alike after a change | Your change did not arrive. Find out why before you believe it |

## Shadows from buildings you cannot see

On the real shot, the roof on the left lies mostly in shade, with only its edge in the sun. Nothing in the picture can throw that shadow. So something tall must stand **outside** the picture.

We put it there: a plain slab, 211 m high, which no camera ever sees (`source/assets/casters.py`). Its only job is to stand in the way of the sun.

Where does such a slab go? Not by trial and error. Start at a point that must be in shade and walk **toward the sun**. If you bump into the slab, the point is in shade. Then do the same from points that must stay sunny, such as the avenue, and make sure you walk past it.

That walk is a few lines of arithmetic. Save it as `walk.py` anywhere and change the numbers to yours:

```python
import math
az, el = math.radians(-57.5), math.radians(27.0)     # shadow direction, height of the sun
to_sun = (-math.cos(az), -math.sin(az))              # one metre toward the sun, across the ground
climb = math.tan(el)                                 # how much the ray rises in that metre
def cross(p, wall_x):
    """Where the walk from p = (x, y, z) toward the sun meets a wall that stands at x = wall_x."""
    x, y, z = p; run = (wall_x - x) / to_sun[0]
    return round(y + run * to_sun[1], 1), round(z + run * climb, 1)
print(cross((-100, 0, 0), -150))                     # -> (78.5, 47.4)
```

A spot on the ground at x = -100 meets the slab's wall 78.5 m along and 47.4 m up. Our slab runs from -45 to 128 along the street and is 211 m high, so that spot is in shade. The same walk from the avenue passes the slab's end, or goes over its top, so the avenue stays sunny. **Tall enough to catch the roof, short enough to leave the street alone.**

Then check with a render of the grey boxes, at the start, the middle and the end. Arithmetic does not know about the other buildings.

## Give yourself your own camera back

If you did chapter 2, the practice camera now sits in `matchmove/solve.json` and wins over your own `camera_keys`. Done with it? Move it aside:

```bash
mv ~/my-shot/matchmove/solve.json ~/my-shot/matchmove/solve_practice.json
```

## Checklist

- [ ] Five or more shadows read, on flat ground, in the biggest picture you have
- [ ] `sun.py` ran with the right `--t` and `--pxscale`
- [ ] The direction agrees with a long, straight building shadow
- [ ] `shot.json` has the sun and the sky
- [ ] You can say in one sentence which faces are lit
- [ ] The ratio of sun to shade on grey boxes matches the reference, on the same two spots
- [ ] The shade is cool, but not blue, not flat and not black
- [ ] All of this happened before anybody judged a material

Next: [Chapter 4, The brief](04-the-brief.md)
