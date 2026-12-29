# Chapter 2: Matchmove

**By the end of this chapter you will have the camera of a real clip: its path, its lens, its height in metres, and a way to turn any pixel of the picture into a place in the world.**

*Lost on a word? [Glossary](glossary.md). No clip to copy? Skip to [chapter 3](03-light-from-shadows.md). New terminal window? [Paste this first](00-start-here.md#every-new-terminal-window).*

This is the longest chapter, and it sounds like the hardest. It rests on one idea that you already use every time you look out of a car window.

## The idea: a moving camera is a measuring tape

Sit in a car. The lamp posts beside the road whip past. The hills in the distance hardly move. Same car, same speed. The difference is depth: near things slide across your view fast, far things slide slowly.

A camera sees the same. Follow one tiny spot, such as the corner of a window, from frame to frame, and its speed tells you how far away it is. Follow hundreds of spots and something stronger happens. Only **one** camera path, one lens and one arrangement of points in space can explain all those movements at once. Wrong answers do not fit. That is **matchmoving**: working out from the footage where the real camera was, so that a camera in Blender can do the same move and your buildings land on the picture.

Here are 1.5 seconds of our practice clip, at second 5. Each dot is a spot we follow, and its tail shows where it was.

![Tracked spots on the practice clip. Blue tails were kept by the solver, red ones were thrown out: cars, steam, people](../media/tracks_kept_and_rejected.jpg)

Look at the blue tails first. On the roofs at the edges, close to the camera, they are long. On the far buildings in the middle they are short. That difference is depth.

Now the long red tails on the road. Those spots are not close. They are **cars**, driving by themselves. They break the rule, and that is how the solver catches them: no single camera can explain both a wall and a taxi. Steam and people go the same way. A few cars slip through in blue, because a car that drives steadily along with the camera looks like a still thing at another distance. Enough honest walls outvote them.

### What we did on the real shot

The shot we wanted came from a 16 second screen recording. We cropped off the bars, the player and the watermark, took 66 frames at 10 a second, 2030 x 866 pixels each, and followed about 500 spots at a time.

Our first solve let every frame's camera be anywhere. It got stuck at an error of 2.3 pixels. Then came one sentence of common sense: cranes and drones move smoothly. So we described the whole path as one smooth curve (a cubic: four numbers for each direction) instead of 66 separate places. The error fell to 0.35 pixels. The answer was a straight push forward, 8 degrees of tilt, a 31.9 mm lens, 196 m up.

You can repeat all of it on our own finished film. We know its true camera, so every number below can be checked.

## Set up

Work inside the `matchmove/` folder of your project from [chapter 0](00-start-here.md). The tools are there, and the project looks for the finished camera there.

```bash
cd ~/my-shot/matchmove
C="$REPO/media/practice_clip.mp4"
S="$REPO/media/practice_frame_5s_4k.jpg"
ls "$C" "$S"
```

The last line must print both names. If it says `No such file`, set `REPO` again (chapter 0, Step 4).

Two rules for the whole chapter:

- **In the picture,** x goes right and y goes **down**, from the top left corner.
- **In the world,** x goes right, y goes along the street, z goes up. The ground is z = 0 and one unit is one metre.

**A clip of your own?** Cut off bars, logos and subtitles first, evenly around the middle ([chapter 1, Step 2](01-study-the-reference.md#step-2-cut-the-baggage-off)). Give the four crop numbers to `track.py` as `--crop w:h:x:y`, and give the same `--crop` and `--width` to every later tool that reads the clip. Then one pixel number always means the same spot.

## Step 1: track the spots (`track.py`)

```bash
python3 track.py "$C" --fps 8 --width 1600 --out tracks.npz
```

It reads 8 frames of every second, 1600 pixels wide. More frames mean more work and no new information.

For each spot it asks: where did this little patch of 21 x 21 pixels go in the next frame? (The method is called Lucas-Kanade, after the two people who thought of it in 1981.)

Trackers lie, though. They drift, or jump to a spot that looks alike. So every step is checked by going **back**. The tool follows the spot forward, then follows the result backward, and measures how far from the start it ends up. A good spot comes home, within 0.6 pixels. A fooled one does not, and is dropped. Every 6 frames it looks for fresh spots, spread over the whole picture, so that one busy roof cannot grab them all.

**How you know it worked:** after about 43 seconds it ends with

```text
1126 features, median track length 32 frames, 872 tracks of 10+ frames -> tracks.npz
```

You want hundreds of tracks of 10 frames or more.

**What goes wrong:** very few tracks means the clip is blurry, dark, or mostly sky and water. `hard cut found` means it jumps to another place, and only the part before the jump is used. One shot, one solve.

(A small flaw we know about: on a 24 fps clip, `--fps 8` reads every picture 1/24 of a second late. Our camera moves about 19 cm in that time. It is the same at every moment, so nothing slides, and we left it.)

## Step 2: solve the camera (`solve.py`)

```bash
python3 solve.py tracks.npz --pitch 45 --move forward --out raw.npz
```

It wants two rough hints:

- `--pitch`: how many degrees the camera looks below the horizon. 0 is level, 90 is straight down. Within about 10 is enough. If you see the horizon, it is a small number.
- `--move`: the main direction: `forward`, `back`, `left`, `right`, `up` or `down`. The camera has to travel. If it only turns on the spot, near and far slide at the same speed, and there is nothing to measure.

If you know the lens, add `--lens 28`. If not, it tries five and keeps the best.

**What it does.** It guesses a lens, a path and a place for every spot. It looks through that guessed camera and measures how many pixels each spot misses the real one. Then it nudges everything a little, all together, until the misses are as small as they get. This is called bundle adjustment.

It starts out generous: spots may miss by 8 pixels. Then it tightens the limit to 4, 2.5, 1.5, 1 and 0.8, throws out what does not fit, and solves again each time. That is where the cars go. You can watch the error fall:

```text
 847 points kept, median error 0.590 px, lens 32.88 mm
 ...
 711 points kept, median error 0.499 px, lens 32.61 mm
GOOD SOLVE (0.50 px) -> raw.npz
```

About 80 seconds. The true lens is 31.9 mm, so this is 2 % off. Anything under 0.8 pixels counts as good.

The result is called raw, because it has the right shape but no meaning yet. It does not know which way is up, where the ground is, or how long a metre is. Step 4 tells it.

### If it says `LENS NOT KNOWN` (`lens.py`)

Our practice camera turns about 9 degrees while it flies. That turn is what gives the lens away. A camera that slides dead straight **without turning** keeps its secret: a wide lens in a shallow world and a long lens in a deep world draw exactly the same tracks.

We learned this on a test clip with a known answer, the foggy [harbour](../examples/harbour/README.md). Its camera turns half a degree. Any lens from 20 to 40 mm fitted equally well. The solver picked 29.5 mm and said `GOOD SOLVE`. The truth was 26.5, and the camera height came out 3 m wrong. Now `solve.py` warns you when the turn is under 4 degrees.

When you see that line, get the lens from something else in the picture: **right angles**. Upright edges all aim at one point far below the picture. Rails or kerbs that run away from you all aim at one point on the horizon. In the real world those two directions are square to each other, and only one lens makes them so.

```bash
python3 lens.py harbour_clip.mp4 --t 5 --width 1280 \
  --vertical 91.4,321.3,95.1,375.7 --vertical 468.6,224.3,472.2,379.3 --vertical 1071.7,292.9,1066.1,390 \
  --along 646.7,414.3,677.9,533.9 --along 815,422.1,914.6,536 --along 838.3,421.7,950,535.8
```

(Use your own clip and your own lines, the harbour clip is not in the repository. Step 3 shows how to read the pixels.) Those were the side of a tank, a lamp post, a mast, two crane rails and the edge of the quay. It answered `LENS 26.7 mm, probably between 26.0 and 27.6`.

Choose long lines, far apart. If it says `TOO LOOSE`, believe it. Make sure an upright edge is really upright: one leg of that crane leans inward, so we left it out.

Then solve again with the lens held still. `lens.py` prints the line for you:

```bash
python3 solve.py tracks.npz --pitch 7 --lens 26.7 --hold --move forward --out raw.npz
```

## Step 3: read pixels with a magnifier (`zoom.py`)

The next tool needs you to point at things: the edge of a building, a lane line, a taxi. First print the whole frame with numbers on it, so you know where to look:

```bash
python3 zoom.py "$C" --t 5 --box 0,0,1600,670 --scale 2 --out whole.png
```

Find your edge, read its rough x and y, then magnify a small box around it. The numbers on the grid are always true pixels:

```bash
python3 zoom.py "$C" --t 5 --box 120,410,160,260 --scale 5 --out zoom.png
```

The box is x, y, width and height. Here it starts at (120, 410), is 160 wide and 260 high, and is enlarged five times.

![The magnifier output: enlarged crops with a cyan grid and yellow pixel labels](../media/magnifier.jpg)

The left panel is that command. To read a corner, find the grid lines around it and estimate. After a few tries you are good to about half a pixel. You can see the sloping edge of the dark tower, from near (186, 524) to near (253, 654). You will meet those four numbers again in a moment.

For a still picture, such as our 4K frame, use `--t 0 --width 0`.

## Step 4: give it an up, a ground and a metre (`level.py`)

Now the solve learns its meaning. You point at four things, all read in **one and the same frame**:

| Option | What you point at | What it learns |
|---|---|---|
| `--vertical` | Two points on one upright edge, top first. Three edges or more, spread across the picture | Which way is **up** |
| `--ground` | A box (left, top, right, bottom) that is mostly road | Where the **ground** is |
| `--along` | Two points on a line that runs away from you on the ground, such as a lane line | Which way is **along the street** |
| `--known` | A true length **lying** on the ground: its two ends, then the metres. Give three | How long a **metre** is |
| `--tall` | Instead of `--known`: a true height **standing** on the ground, foot first, then top | The same |

Good rulers that lie down: a New York taxi is 4.9 m, other cars 4.6 to 4.9, a lane 3.0 to 3.4. Good rulers that stand up: a person 1.7 m, a door 2.0 to 2.1, a storey 3.3 to 4. Do not mix up the two options, or the whole world comes out at the wrong size.

```bash
python3 level.py raw.npz --t 5 --ground 780,330,930,665 \
  --vertical 186,524,253,654 --vertical 1151,60,1136.6,140 --vertical 1306,482,1275,570 \
  --along 835.25,610,840,460 \
  --known 870.2,582,870.5,608,4.9 --known 848,487,848,509,4.9 --known 848.7,414.3,848.9,435,4.9 \
  --out solve.json
```

Three building edges, one lane line, three taxis, and a box of road. All of it is read at second 5, because the camera moves and `--t` is one moment. Here is every click in that command:

![The frame at second 5 with three upright edges in blue, a lane line in green, three taxis in yellow and the ground box in white](../media/level_clicks.jpg)

**Why edges find "up".** The camera looks down, so upright edges lean in the picture. But each edge, together with the lens, forms a flat sheet in space, and "up" lies somewhere in that sheet. One sheet leaves many choices. Three sheets share only one direction. The tool finds it and prints how badly each edge disagrees. Ours agree within **0.06 degrees**. Under 0.5 is fine. Above 0.8, it tells you to drop the worst one.

**Why three rulers.** One taxi could be a misread. The tool takes the middle answer and prints how far apart they were. Ours: 5 %.

**When the camera looks almost level,** upright edges hardly lean, so they say little. Then give two or three parallel `--along` lines: they meet at the horizon. On the harbour clip that cut the wobble in the tilt from 0.65 degrees to 0.24.

### Why not just use the road?

A road is flat, so why not lay a plane through the solved road points? We tried. The camera came out 150.9 m high when the truth is 196. Cars stand on the road and drift in the solve, and they tilt the plane. **Buildings do not move. Cars do.** So the `--ground` box only finds how high the road is, never which way is up.

### The answer

| | Found | Truth |
|---|---|---|
| Camera height | 192.2 m | 196.2 m |
| Looks down by | 44.8 degrees | 44.3 degrees |
| Distance travelled | 45.2 m | 46.4 m |

Within 3 %, from nothing but a video and the length of a taxi. The tool writes `solve.json`, and prints one line to copy into `shot.json`:

```text
for shot.json: "aspect": 2.388, "clip_range": [0, 9.75]
```

`aspect` is the picture's width divided by its height. `clip_range` is the first and last second that the solve covers. For the practice clip both are already in your `shot.json`.

From now on your project looks through the solved camera, and `--shot 5` means second 5 of the clip:

```bash
cd ~/my-shot
./preview.sh example_block out/solved.png --shot 5
```

It looks almost like your first picture, because the starter camera was copied from this solve. With a clip of your own, this is the moment the view changes.

**What goes wrong:**

- `only N solved points in --ground box`: draw the box bigger.
- The rulers disagree by 20 % or more: one of them is not as long as you think.
- Wet ground is a mirror. Things stand on their own reflection, and it is easy to read the bottom of the reflection as the bottom of the thing. Look for the line where the picture starts to repeat upside down.

## Step 5: unroll the picture into a map (`rectify.py`)

Now something fun. Choose a height. For every pixel, shoot a line from the camera into the world and see where it meets a flat floor at that height. Draw the floor from straight above. You get a map with a ruler on it.

```bash
cd ~/my-shot/matchmove
python3 rectify.py "$C" solve.json --t 5 --z 0 --area=-58,46,100,300 --ppm 8 --out plan_ground.png
python3 rectify.py "$C" solve.json --t 5 --z 112 --area=20,75,45,130 --ppm 14 --out plan_roof.png
```

`--z` is the height of the floor. `--area` is the part of the world to draw: left, right, near, far, in metres. (Keep the `=` sign. Without it, a number that starts with a minus looks like a new option.) `--ppm` is pixels per metre.

![The same frame unrolled at street level (z = 0) and at roof level (z = 112 m)](../media/plan_views.jpg)

Left, the street: roads, kerbs and crosswalks at true size, with a line every 10 metres. You can read the footprint of a building straight off it. Right, the same frame unrolled at 112 metres, and now that roof is true and the street is not.

**Only things AT the chosen height are in their true place.** Everything else leans away. So make one map per roof level. We made seven.

And here is the trap. At the **wrong** height, a roof still looks square and tidy. It is only the wrong size and in the wrong place. So how do you know how high a roof is?

## Step 6: never assume a height (`pick.py`)

The same corner, seen at two moments, gives two lines of sight. Where they cross is the corner. Nothing is assumed.

```bash
python3 pick.py solve.json --px 1251.6,408.2@1 --px 1359.3,601.5@9
```

```text
triangulated [ 32.49  69.8  108.46] ray gap 0.10 m (good)
clicks half a pixel off would move it by about 0.2 m, mostly nearer or farther
```

That is a roof corner of the block under the two wooden water tanks, at second 1 and second 9: 32.5 m right, 69.8 m along the street, 108.5 m up.

Read both lines. The **ray gap** says how close the two lines of sight pass each other, so whether your two clicks mean the same corner. The second line says how much a tiny slip of the hand would move the answer. Another corner of the film, 66.5 m up in truth, came out at 61.4: its gap was 0.02 m (perfect), and its second line said 1.8 m (loose). Good agreement is not the same as good depth. Take two moments that are far apart, and a corner that is close.

If the answer is `too loose`, use the ground instead. `pick.py` also works from one click when you know one fact:

```bash
python3 pick.py solve.json --t 5 --px 698,420 --z 0          # it stands on the ground: where?
python3 pick.py solve.json --t 5 --px 1305.4,480.5 --y 69.8  # it is on a wall at y = 69.8: how high?
```

Click the foot of the building with `--z 0`, take the `y` it gives you, and use that `--y` for the corners above.

### The 25 metre roof

For one block behind the rust-coloured steel frame we assumed the roof was 85 to 94 m high, and drew the map at that height. It looked perfect at second 4. Every edge was square, every vent sat where we expected.

It would have slid in the moving shot. **Any** height gives a tidy map. Only the movement of the camera can say which one is true. At 19:06 an agent compared about 70 corners at two moments and proved that the roof was about 60 m up, roughly 25 m lower. Everything on it stood in the wrong place.

So the rule is: **check every important object at the start, the middle and the end of the move,** before you build on it.

## Does it match? Grey boxes on the plate

Numbers are not proof. A picture is. Put plain boxes where you measured things, look through the solved camera, and lay the result over the real frame.

Save this as `assets/plate_boxes.py`. The first box comes from the corner we just measured, the second is the hedge on the plaza:

```python
from lib.core import *
def build():
    c = collection('plate_boxes'); b = MB('grey')
    b.box((32.5, 69.8, 0), (45, 91, 108.5), 'grey_test')                # the block under the two wooden tanks
    b.box((-29.5, 139.6, 0), (-24.6, 171.5, 1), 'grey_test')            # the hedge on the plaza
    b.obj('plate_boxes', c)
```

`MB` is our mesh builder ([chapter 5](05-modelling-detail.md)), and a box is two opposite corners and a material. Now three moments of the clip:

```bash
cd ~/my-shot
for t in 1 5 9; do
  ./preview.sh plate_boxes out/boxes_$t.png --shot $t --w 1600
  ffmpeg -v error -y -ss $t -i "$C" -frames:v 1 out/plate_$t.png
  python3 check.py overlay out/boxes_$t.png out/plate_$t.png out/overlay_$t.png
done
```

Each round renders the boxes, cuts the same second out of the clip, and mixes the two half and half. (If you tracked with `--crop`, add `-vf "crop=w:h:x:y"` to the second line. `STUB grey_test` in the output is fine: there is no such material, so it stays grey, as we want.)

![Grey boxes laid over the practice clip at 1, 5 and 9 seconds](../media/greybox_overlay.jpg)

The camera moved 37 metres between the first picture and the last. The big box still has its corner on the corner of the real roof, and the pale strip still covers the hedge. That is a camera you can build on.

Two tips. Set `"float": 0` in `shot.json` while you check, because the project adds a few centimetres of drone wobble that the real camera did not have. And put boxes near the **corners** of the picture too, not only in the middle. The next section says why.

### Real lenses bend straight lines

Our solver believes in a perfect lens. The practice clip is a render, so it has one, and that makes it a friendly exam. Real wide lenses, on drones and phones above all, bow straight lines near the edges of the picture.

The solver will not tell you. We bent the practice tracks on purpose, by 17 pixels in the corners, and it still said `GOOD SOLVE`, with the same error as before. The camera height was 3 metres off, quietly.

So test it yourself. Open a full-size frame and lay a ruler along a long building edge near the side. If the edge bows, straighten the clip first (Blender's Movie Clip Editor can do that, and many camera apps too), solve the straight version, and bend your finished render back at the end so it matches the footage. Render a little more than the frame when you do, because bending pulls the edges inward and leaves empty corners. That is called overscan: for 10 percent, render 1.1 times as wide and high with the lens divided by 1.1, bend, then crop. Our scripts have no switch for it, so test one frame first.

Phones and drones also read the picture line by line, so fast moves come out slanted. We did not handle that. Choose a calm part of the clip.

### The same test on a clip the tools had never seen

We built the tools on the practice clip. For a harder exam we rendered 10 seconds of the [harbour](../examples/harbour/README.md) and gave the tools nothing but the picture and one ruler: a shipping container, 12.19 m long. (It was not a fully blind exam. The Claude that ran it had seen the true camera in the example's files. The tools had not.)

| | First try | With `lens.py` and `--hold` | Truth |
|---|---|---|---|
| Lens | 29.5 mm | 26.7 mm | 26.5 mm |
| Camera height at 5 s | 43.0 m | 39.3 m | 40.0 m |
| Looks down by | 8.1 degrees | 7.2 degrees | 7.2 degrees |
| Distance travelled | 14.6 m | 13.1 m | 12.8 m |

The first try passed every check we had at the time, with the wrong lens. That is why `lens.py` and the warning exist now.

![Grey boxes with orange outlines on the harbour clip at 5, 1 and 9 seconds](../media/harbour_match.jpg)

Ten boxes, checked at seconds 1, 5 and 9. They miss by half a pixel as a rule and by 1.6 at worst. The fog was the hard part: 311 spots to follow, against 1,126 in the practice clip, because fog has no corners. One thing is still untested: the water in this clip stands still, and real waves do not.

## When the solve is weak

`WEAK SOLVE` means the error stayed above 0.8 pixels. In this order:

1. **Does the camera really travel?** If it only turns, there is nothing to solve.
2. **Try another piece of the clip,** with `--start` and `--end` (seconds) on `track.py`. Long tracks are strong evidence.
3. **Change `--pitch`.** Try 30, 45, 60.
4. **Give it the `--lens`,** if the camera's data tells you.
5. **Check the crop.** A logo or a subtitle makes tracks that never move.
6. **Change `--degree`.** The path is a smooth curve with `--degree 3`. A long, winding move may need 4 or 5. We only used 3.

If the error stays above 1 pixel, do not carry on and hope. Everything later stands on this.

## Other kinds of shot

- **A drone sideways, a crane up.** Same steps, with another `--move`.
- **No street: a monastery, a castle, a farm.** The same options work, you only point at other things.
  - `--ground`: any flat place in view, such as a courtyard, a terrace or a car park. It becomes z = 0, and the valley below is simply negative.
  - `--along`: one straight line lying on that flat place, such as the foot of a wall. It only decides which way is "forward".
  - `--vertical`: door frames, window frames, flagpoles, corner posts. Never the outer walls of a fortress or a Tibetan monastery. They lean inward on purpose, and they would tilt your whole world.
  - `--tall` instead of `--known`: people, doors and storeys that stand on the flat place.
  - Clouds move. If the solve is weak, crop the sky away, and cut the same amount off the bottom.
  - Honesty: we have not done this on real mountain footage. We did try the solver on made-up spots around a hill, with far ranges behind it. The true lens was 28 mm. A slow orbit gave 27.3, a push 28.0 (with a `LENS NOT KNOWN` warning, because it hardly turned), a rise 28.1.
- **Handheld or shaky.** The smooth curve cannot follow fast wobble. That is the price of throwing cars out. We have not tried it.
- **A camera that only turns.** No depth, so no solve. Guess the lens and set up the camera by hand.
- **No clip at all.** Write the camera yourself as `camera_keys` in `shot.json`. [Chapter 0](00-start-here.md#turn-three-dials) shows how, and [chapter 13](13-make-your-own.md) says more.

## Extra: lining up a second still

Sometimes there is a better still of the same moment, such as the ungraded frame from [chapter 1](01-study-the-reference.md#step-6-look-for-the-ungraded-and-the-clay-versions), but it is cropped or stretched a little differently. You want to read pixels in the still and use them in the solve.

We did this once and have not made a tool of it. The recipe: cut both pictures into small patches. Find each patch of one in the other. Then look for the stretch and shift that explains most of the matches, and ignore the patches that disagree. Ours was 0.9707 times as wide and 0.9598 times as high, plus a shift, with about 1 pixel of error left. The four numbers are called `REF` in `source/lib/shot.py`. They are what lets a film's preview crop the same window out of the render and the reference.

## Checklist

- [ ] Bars, logos and subtitles are cropped away, evenly around the middle
- [ ] `track.py` gave hundreds of tracks of 10 frames or more
- [ ] `solve.py` said `GOOD SOLVE`, and not `LENS NOT KNOWN`
- [ ] `level.py`: upright edges agree within 0.5 degrees, rulers within about 10 %
- [ ] The camera height sounds believable for this shot
- [ ] Every important roof was found from two moments, not assumed
- [ ] Grey boxes sit on the real corners at the start, the middle **and** the end, and near the corners of the picture too
- [ ] Long straight edges at the sides of the picture are straight

Next: [Chapter 3, Light from shadows](03-light-from-shadows.md)
