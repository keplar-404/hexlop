# Chapter 11: The final render

**By the end of this chapter you will have every frame of your shot rendered and graded at full size, after an overnight run you could trust.**

*Work in the project folder: `~/my-shot`, or `source/` for the film itself. Lost on a word? [Glossary](glossary.md). New terminal window? [Paste this first](00-start-here.md#every-new-terminal-window).*

## 23:01

At 22:50 on the first night we started the final render. The log was spotless:

```text
FRAME beauty 1 231.7s 22:54:00
FRAME beauty 9 231.4s 22:57:52
```

At 23:01 we opened the first finished frames at full size. They looked like the left half of this picture:

![The same view with the textures missing (left, magenta signs and flat surfaces) and correct (right)](../media/mistake_missing_textures.jpg)

The billboards were solid magenta. The brick was flat, and the rooftops had lost their dirt. It was still, technically, a picture of a city, and as a thumbnail it might have passed.

The reason was dull. We had moved the scene file to a new folder. A `.blend` does not normally hold its pictures. It holds the path to each one, and after a move those paths point at nothing. Blender does not stop for that. It paints the missing pictures magenta and carries on, and it would have carried on for 17 hours.

We stopped it after 12 minutes, put the pictures inside the file, added a guard that refuses to start without them, and set off again at 23:04. The last frame landed 17 hours 34 minutes later, with no crash and no retry.

So this chapter is not really about rendering. The computer does that. It is about making your mistakes in the first ten minutes, while they are cheap: measure before you promise, check before you launch, put the frames in an order that shows faults early, and open the first one.

## Part A: choose the size and the samples by measuring

**Samples per pixel** is how many light paths Cycles follows for each pixel. Few samples are fast and grainy. Many are slow and smooth. A **denoiser** then cleans up the grain. Ours is Intel Open Image Denoise.

Do not guess what your machine can do. Time one real frame. Ours, on the MacBook Air M5:

| Setting | Time for one frame |
|---|---|
| 8K, 64 samples | 477 s |
| 8K, 32 samples | 225 s |
| 4K, 128 samples | 199 s |

### Pixels or samples?

Look at the last two rows. They cost about the same, because they follow the same number of light paths: 8K has four times the pixels, and each gets a quarter of the samples. (4K is a little quicker, probably because easy pixels are allowed to stop early.) So which one is the better buy?

![The same two patches of frame 121. Left: 4K with 128 samples, enlarged. Right: 8K with 32 samples. The right one shows the cracks in the road, the manhole covers and the railings](../media/pixels_vs_samples.jpg)

Look at the cracks in the road, the manhole cover and the railings on the roof. The left picture is perfectly clean. It is clean the way an empty room is tidy. The right one has four times as many real pixels, and the denoiser has four times as much to work with. Shrink the 8K frame to 4K and, to our eyes, it is still at least as sharp as the other one.

So we chose pixels over samples. On the night that was an argument and not a measurement. We rendered the 4K frame only for this guide, and were relieved.

The choice has a price. Few samples mean the denoiser has to guess more, and guesses can crawl when the picture moves. [The shimmer test](10-review.md#the-shimmer-test) tells you whether yours do. If they do, add samples, or render a [second pass](13-make-your-own.md#scale-up-for-a-strong-machine) and average the two.

### How to time a frame properly

```bash
./pass.sh cinematic_city.blend beauty --w 7680 --spp 32 --min 16 --frames 121-121 --out out/time_a
```

Three things to know:

1. **The first render on a Mac is slow once.** Metal, Apple's graphics system, has to compile its programs before it can use them. Our first Cycles render of the evening, a few grey boxes, took 126 seconds. The same picture straight after took 2.4. So run the test twice and believe the second.
2. **Use a new output folder for every test.** A frame that already exists is skipped. That is what makes the final render safe to restart. It also means a second test into the same folder renders nothing, "finishes" in a second, and makes your laptop look wonderful.
3. **Measure on a quiet machine.** The same frame took 30 seconds on a quiet machine and 60 while a smoke simulation was running.

### Testing other settings

`--set` changes any Cycles setting for one run:

```bash
./pass.sh cinematic_city.blend beauty --w 2560 --spp 32 --frames 121-122 --out out/t_bounces --set max_bounces=4,diffuse_bounces=2
```

We tried fewer light bounces, no light tree (`use_light_tree=False`) and a looser noise limit (`adaptive_threshold=.03`). Fewer bounces saved nothing we could measure, so the quality stayed.

If two tests give exactly the same time and the same picture, do not celebrate. [Your setting did not arrive](14-mistakes.md#the-speed-test-with-four-equal-results).

## Part B: what the render settings are

You do not need to change any of these. They are all in one place, near the top of [`render_pass.py`](../shared/source/render_pass.py):

| Setting | Ours | What it does |
|---|---|---|
| `adaptive_threshold`, `adaptive_min_samples` | .01, 16 | Easy pixels, like a flat wall, stop early. None gets fewer than 16 samples |
| `use_denoising` | off | Blender does not denoise. Our compositor does it later, with better helpers |
| `denoising_store_passes` | on | Saves the plain colour of each surface and the way it faces. The denoiser uses both to tell noise from detail |
| `max_bounces` | 5 | How often light may bounce. 3 times off dull surfaces, 2 off shiny ones, 12 through see-through ones |
| `sample_clamp_direct`, `sample_clamp_indirect` | 40, 6 | Caps one very bright light path, so it does not leave a white dot. It also takes a little real light out of glints and bounces. If those look dull, raise the second number before you touch the grade |
| `caustics_reflective`, `caustics_refractive` | off | Sunlight that bounces off glass or chrome onto something else is left out, because it makes heavy noise. The price: windows throw no bright patches onto the street. If your shot needs them, fake a few with spot lights |
| `motion_blur_shutter` | .5 | The shutter is open half of the time, as in a film camera. Moving cars smear a little |
| `use_animated_seed` | on | The grain changes every frame, so it does not sit still like dirt on a window |
| `use_pass_z`, `use_pass_mist` | on | The distance to every pixel. The haze needs it ([chapter 9](09-haze-and-grade.md#step-5-a-clean-distance-layer)) |

## Part C: before you launch, the pre-flight

Six steps, in this order. On the night we skipped C2 and C6, and you have seen what happened.

### C1. Assemble the scene

```bash
./assemble.sh cinematic_city.blend
```

This builds every module and saves the file. It prints one line for each module, then a total. For the film that is 7,496,077 unique triangles in about 44 seconds. If a line says `!!!`, `FAILED` or `STUB`, fix that first.

### C2. Pack the textures, and make the file refuse to lose them

Packing copies every picture inside the `.blend`. Then you can move it wherever you like.

```bash
( . ./env.sh; lock; "$BLENDER" -b cinematic_city.blend --python pack.py -- packed.blend ) && mv packed.blend cinematic_city.blend
```

The brackets make sure the render lock is given back when the job ends.

**How to know it worked:** the output says `MISSING []` and ends with `SAVED`. For our scene it also says `IMAGES 37 PACKED 35`. The other two are Blender's own buffers, not files. The packed file was 855 MB.

There are two nets here, and both are there to fail loudly. [`pack.py`](../shared/source/pack.py) has this line just before it saves:

```python
if bad: sys.exit(5)
```

If one picture is missing, it stops and saves nothing. A packer that prints a warning and saves anyway is worse than none. The second net runs at the start of every render:

```python
if _miss: raise SystemExit(f'Error: missing textures {_miss}')
```

### C3. Export the camera for each frame

The haze is added after rendering, outside Blender, so the compositor must know where the camera was.

```bash
( . ./env.sh; lock; "$BLENDER" -b --factory-startup --python pipeline/cam_export.py )
```

This writes `pipeline/cams.npz`. Run it again every time the camera changes. If you forget, the haze drifts against the buildings, and you will spend an evening looking for a bug in the haze.

### C4. Make the sun shadow map

```bash
./pass.sh cinematic_city.blend sunmap --w 8192 --out render/sun
```

One picture of the city as the sun sees it. The haze uses it to find the light shafts ([chapter 9](09-haze-and-grade.md#step-3-the-suns-shadow-map)). Make it again whenever a building or the sun changes. The file is big: about 950 MB for our scene.

### C5. Bake the steam, if your shot has any

```bash
./fx/bake_all.sh
```

Plan on about 30 minutes for each of the two plumes ([chapter 8](08-steam.md#the-full-quality-bake)). This script does not take the render lock, so run it when nothing else is rendering. No steam in your shot? Skip it, and put `NO_STEAM=1` in front of the commands in parts D and E.

### C6. One frame all the way through, and look at it

```bash
./pass.sh cinematic_city.blend beauty --w 7680 --spp 32 --min 16 --frames 121-121 --out out/pre
python3 pipeline/comp.py out/pre out/pre_comp --frames 121 --sun render/sun --nosteam
```

Open `out/pre_comp/comp_0121.png` at actual pixels (in Preview on a Mac: View, then Actual Size). Four minutes, and it would have caught the magenta.

## Part D: the render order, and why

```bash
nohup ./render_all.sh 7680 32 0 > /dev/null 2>&1 &
```

The three numbers are the width, the samples and the pass. Each pass uses a different noise pattern. We ran only pass 0. `nohup` and the `&` keep it going after you close the window. Everything worth reading goes to `render/log_p0.txt`.

The number of frames comes from `frames` in `shot.json` (the film has none, so it uses 240). For a quick test you can put another number in front: `FRAMES=48 nohup ./render_all.sh ...`. Then use the same number for `follow.sh`.

The clever part is the order. It does not render 1, 2, 3, 4:

| Step | Frames | How many | What you have now |
|---|---|---|---|
| 1 | 1, 9, 17 ... | 30 | The whole move, sampled, in about two hours |
| 2 | 5, 13, 21 ... | 30 | Every 4th frame: a 10 second preview |
| 3 | The steam, all frames | 240 | About 15 seconds each, at 2560 pixels |
| 4 | 3, 7, 11 ... | 60 | Every 2nd frame: a smoother preview |
| 5 | 2, 4, 6 ... | 120 | The film |

In the script it is these three lines, the middle one shortened:

```bash
beauty 1-$N:8; beauty 5-$N:8
[ -n "$NO_STEAM" ] || ... run steam ...
beauty 3-$N:4; beauty 2-$N:2
```

Three things come out of that:

- **Faults show up early.** In the normal order, a broken frame in the middle of the move turns up at hour 9. Here it turns up within about two hours.
- **You can watch something early.** Ours was ready at 03:57, which is early in both senses.
- **You can stop it at any moment.** A frame gets a temporary name and is renamed only when it is whole, so a killed job never leaves half a frame. Run the same command again and it skips what exists.

[`render_all.sh`](../shared/source/render_all.sh) also keeps the Mac awake, and tries again up to 8 times if Blender crashes. If some frames still fail, the log ends with `FINISHED WITH GAPS` instead of `ALL DONE`.

## Part E: grade while it renders, and save the disk

A raw 8K frame is 773 MB. Times 240 that is about 185 GB, and we had 246 GB free. So each finished frame is squeezed at once by [`compact.py`](../shared/source/pipeline/compact.py). It keeps the four things the grade needs (noisy colour, plain surface colour, surface direction and distance) and throws away the rest: 296 MB a frame, about 71 GB in all. It also writes an empty file, `beauty_0121.ok`, which means "this one is whole".

The grade runs beside the render, in a second terminal:

```bash
./follow.sh
```

It waits for frames that are whole, grades each one at low priority, and prints `graded 12`. The results are 16-bit PNG files in `render/final`. If grading fails three times in a row it stops and shows you the error, instead of failing politely all night. Beside the render it costs a little speed: about 4 minutes a frame instead of 3 min 45 s.

`follow.sh` expects the film's folder names. If your width is not 7680, name yours, and repeat the same words in front that you gave to the render:

```bash
NO_STEAM=1 ./follow.sh render/beauty_w3840_p0 render/final
```

**One gap we know about.** If the machine dies after a frame is written but before it is squeezed, that frame has no `.ok` file. The renderer skips it, and the grader waits for it forever. It did not happen to us. If it happens to you, run `python3 pipeline/compact.py render/beauty_w7680_p0/beauty_0121.exr` by hand, with your own frame number.

## Part F: the first frame, at 100 percent

You know why. Do not trust a log that says the frame finished. A frame can finish perfectly and be wrong.

When the first one is graded, open it at actual pixels and go through this list:

- [ ] No magenta anywhere
- [ ] Brick, stucco and asphalt show texture, not flat colour
- [ ] Signs show their pictures and letters
- [ ] Steam is there, if you have it, and not black in the shade
- [ ] Haze looks as it did in your tests
- [ ] Grain looks fine, not blocky
- [ ] The picture is the size you expect

## Part G: while it renders

### Watch it with status.sh

```bash
./status.sh
```

Here it is in the middle of a small test: 32 frames, 1600 pixels wide, no steam.

```text
Tue Dec 15 19:49:23 PST 2026
Now drawing from 'AC Power'  -InternalBattery-0   95%; AC attached; not charging present: true
RENDER ALIVE
GRADER ALIVE
beauty 22/32  steam 0/32  graded 5/32
FRAME beauty 21 5.1s 19:49:04
FRAME beauty 29 4.3s 19:49:08
PASS DONE
FRAME beauty 19 6.3s 19:49:17
FRAME beauty 23 4.2s 19:49:21
81Gi free
```

From the top: the time, the battery (if it says battery, plug in), whether both jobs are alive, how many frames you have, the latest log lines, any errors, and how much disk is left.

### Look after the laptop

Ours had no fan. That does not mean it cannot do the job. It means you treat it kindly:

- **Plugged in the whole time.**
- **Lid open.** A closed lid sleeps a Mac, even while `caffeinate` is running. The render stops, the clock does not, and you wake up to a gap.
- **Browser closed.** Overnight a frame took 3 min 45 s. In the afternoon, with Chrome open, it took 5 min 20 s. With Chrome closed it went back to about 4. That was memory, not heat.
- **An eye on the disk.** The graded PNG files and the squeezed renders both add up.

### Preview clips

Once every 4th frame is graded, you can watch the film early:

```bash
./preview_clip.sh 4 out/preview_every4.mp4
```

The number is the step. With 4 you get 60 pictures, 6 a second, so the clip still lasts 10 seconds and moves at the right speed. With 2 it is 12 a second. Do not run it before every frame it needs is graded: ffmpeg stops at the first gap.

Previews show what single frames cannot: timing, motion and pops.

### If it stops: resume

Run the same two commands again, with the same words. Finished frames are skipped.

**Do not change any setting between runs.** Frames that exist keep the old setting, new ones get the new one, and your film will switch looks in the middle.

To change only the grade, delete the PNG files you want redone from `render/final` and run `./follow.sh` again. The renders themselves stay.

## Part H: the full command list

Everything from an empty folder to a checked set of frames.

```bash
# 0. once: textures, if you have not made them
python3 lib/textures.py

# 1. build the scene
./assemble.sh cinematic_city.blend

# 2. pack the textures into the file
( . ./env.sh; lock; "$BLENDER" -b cinematic_city.blend --python pack.py -- packed.blend ) && mv packed.blend cinematic_city.blend

# 3. per-frame camera for the compositor (again whenever the camera changes)
( . ./env.sh; lock; "$BLENDER" -b --factory-startup --python pipeline/cam_export.py )

# 4. sun shadow map for the haze
./pass.sh cinematic_city.blend sunmap --w 8192 --out render/sun

# 5. steam simulation (skip if none)
./fx/bake_all.sh

# 6. time one frame, then grade it and look at it at 100 percent
./pass.sh cinematic_city.blend beauty --w 7680 --spp 32 --min 16 --frames 121-121 --out out/pre
python3 pipeline/comp.py out/pre out/pre_comp --frames 121 --sun render/sun --nosteam

# 7. the final render, in the background
nohup ./render_all.sh 7680 32 0 > /dev/null 2>&1 &

# 8. in a second terminal: grade as frames appear
./follow.sh

# 9. whenever you like
./status.sh
./preview_clip.sh 4 out/preview_every4.mp4

# 10. when ./status.sh shows graded 240/240
python3 verify.py 240 render/final
```

The last step, checking every frame, and then encoding, is chapter 12.

## Checklist

- [ ] One real frame timed on a quiet machine, in a new output folder
- [ ] Resolution and samples chosen from the timing, with a finish time you can say out loud
- [ ] Scene assembled, textures packed, `MISSING []` printed
- [ ] `pipeline/cams.npz` and `render/sun` made after the last camera change
- [ ] Steam baked, or `NO_STEAM=1` set
- [ ] One frame taken all the way to a graded picture and opened at 100 percent before launch
- [ ] `render_all.sh` started, `follow.sh` running in a second terminal
- [ ] First finished frame opened at 100 percent: no magenta, textures, signs, haze right
- [ ] Laptop plugged in, lid open, browser closed, disk space checked
- [ ] `status.sh` shows graded 240/240

Next: [Chapter 12, Deliver and share](12-deliver-and-share.md)
