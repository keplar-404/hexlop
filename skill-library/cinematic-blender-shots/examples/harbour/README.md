# Foggy harbour at sunrise

![A container harbour at sunrise, seen through low fog](../../media/second_shot.jpg)

A fresh Claude made this still in 23 minutes with only the `cinematic-blender-shots` skill: no reference clip, no downloaded models. It has 726,394 unique triangles. While it worked it also found and fixed a few faults in the skill, and those fixes are in the version you have.

## Rebuild it

Set up Blender, Python and ffmpeg first (chapter 0, steps 1 to 4). Run steps 1 and 2 from the top folder of the repository.

**1. Make a project.**

```bash
skill/cinematic-blender-shots/scripts/new_shot.sh ~/harbour
```

**2. Add this example, and the vehicle library it borrows trucks from.**

```bash
cp -R examples/harbour/. ~/harbour/
cp source/assets/vehicles.py ~/harbour/assets/
```

**3. Make the textures.** About 45 seconds.

```bash
cd ~/harbour
python3 lib/textures.py
```

**4. Take a quick look, fog and grade included.** 24 seconds on our M5.

```bash
./look_test.sh first 1600 32
```

Open `out/first.png`. It should look like the picture above. The build must end with `TOTAL unique tris 726,394`.

**5. Change the mood.** Edit a number in `look.json`, then regrade the same render. 6 seconds.

```bash
KEEP=1 ./look_test.sh second 1600 32
```

**6. Make the full still.** Build, export the camera, make the sun map, render, then add the fog and the grade. About a minute in all, of which the render is 34 to 39 seconds.

```bash
./assemble.sh harbour.blend
( . ./env.sh; lock; "$BLENDER" -b --factory-startup --python pipeline/cam_export.py )
./pass.sh harbour.blend sunmap --w 8192 --out render/sun
./pass.sh harbour.blend beauty --w 2560 --spp 128 --frames 120 --out render/still
python3 pipeline/comp.py render/still render/final --sun render/sun --nosteam --frames 120 --bits 16
```

The result is `render/final/comp_0120.png`. Chapter 11 explains every command.

## What is in here

| File | What it holds |
|---|---|
| `shot.json` | Camera, lens, sun, sky and the list of modules |
| `look.json` | The fog and the grade |
| `assets/quay.py` | The slab, lamps, trucks, people and the sea |
| `assets/stacks.py` | The yard: 1,154 containers. The ship carries 249 more |
| `assets/cranes.py`, `assets/ship.py`, `assets/warehouse.py` | One file each |
| `assets/far.py` | Silos, sheds, a second ship, a tug, hills and gulls, all behind the fog |
| `assets/greybox.py` | The plain boxes that tested the camera and the fog before any detail existed |
| `lib/mats/harbour.py` | Wet concrete, harbour water, container paint, crane and hull paint |

## The move

![Ten seconds of the slow push over the harbour](../../media/harbour.gif)

A later draft of the whole 10 seconds: every third frame, 1280 pixels wide, 16 samples. The 80 frames rendered in about 2 minutes and took another 14 to grade on a busy machine. We then used this clip to test the camera matching on something it had never seen: the result is in chapter 2.

## What is less than perfect

- The second crane is mostly hidden behind the first.
- The ship's side and the tug are plain.
- The far hill ends abruptly.
- Some soft dark crane reflections are left on the quay.
- Only the camera and the roof fans move. Trucks, people, gulls and water stand still.

The names on the ships, the crane and the containers were made up for this picture. They are not meant to be any real company.
