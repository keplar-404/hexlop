# Snowy village at dusk

![A snowy mountain village at dusk: lit windows, smoke from the chimneys, a church, and the last pink light on one peak](../../media/village.jpg)

A fresh Claude made this still in 31 minutes with only the `cinematic-blender-shots` skill and this request:

> Use the cinematic-blender-shots skill. No reference, one still frame first. A snowy mountain village at dusk, seen from a drone above the rooftops, smoke from the chimneys.

(It also had a time limit, and was told to look at every picture it made and judge it like a film artist.)

Nothing was downloaded. It has 4,293,054 unique triangles: 102 houses and barns, a church, 28,786 trees on the slopes, 38 lamps, 42 people and one snowman. It also found 13 faults in the skill. Most of them are fixed in the version you have.

## Rebuild it

Set up Blender, Python and ffmpeg first (chapter 0, steps 1 to 4). Run steps 1 and 2 from the top folder of the repository.

**1. Make a project.**

```bash
skill/cinematic-blender-shots/scripts/new_shot.sh ~/village
```

**2. Add this example, and the people and cars it borrows from the film.**

```bash
cp -R examples/village/. ~/village/
cp source/assets/people.py source/assets/vehicles.py ~/village/assets/
```

**3. Make the textures.** About 45 seconds.

```bash
cd ~/village
python3 lib/textures.py
```

**4. Make the picture,** smoke, fog and grade included. About a minute on our M5.

```bash
./still.sh first 1600 32
```

Open `out/first.png`. The build must end with `TOTAL unique tris 4,293,054`.

**5. Change the mood.** Edit a number in `look.json`, then regrade the same render in a few seconds:

```bash
KEEP=1 ./still.sh second 1600 32
```

For the full size, use `./still.sh big 2560 128 48`. The numbers are the width, the samples, and the samples for the smoke.

## What is in here

| File | What it holds |
|---|---|
| `shot.json` | Camera, lens, sun, sky, the list of modules, and the ridge that shades the village |
| `look.json` | The fog and the grade |
| `still.sh` | The whole chain for one picture |
| `lib/valley.py` | The one place that knows how high the ground is, where the lanes run and where the houses stand. Every module asks it, so nothing floats |
| `assets/terrain.py` | Valley floor, slopes, the far range, and the ridge outside the picture |
| `assets/houses.py` | 15 designs. Every plank, shutter and icicle is its own part |
| `assets/church.py`, `assets/forest.py` | The church, and spruces built branch by branch |
| `assets/dressing.py` | Lamps, fences, parked cars, people, the snowman |
| `assets/sky_veil.py` | The pink clouds: one see-through card, 9.5 km away |
| `assets/smoke_spots.py` | Finds the chimney tops and writes `steam.json` |
| `fx/smoke.py` | The chimney smoke |
| `assets/greybox.py` | The plain houses that tested camera, sun and fog before any detail |
| `lib/mats/winter.py` | Snow, dark timber, lit windows, plaster, ice |

## Three things worth stealing

**The shade comes from a mountain you cannot see.** At dusk the valley is blue and only a peak still has sun. So a ridge, 330 m high and 1,500 m away, stands outside the picture in the way of the sun.

**The smoke is drawn and not simulated.** Our baked steam died four metres above the chimneys. `fx/smoke.py` fills a box with fog, and its material draws a column that rises, bends with the wind and gets wider. No bake, no waiting. To use it in another still, copy `fx/smoke.py` and `fx/steam.py` into your project and list your chimneys in `steam.json`. The top of `smoke.py` explains every number. It stands still, so for a film use the real simulation.

**Lamps have to shout.** The lamps are 650 to 950 watts each. In a picture exposed for dusk, a normal bulb does nothing.

## What is less than perfect

- The roofs and fields closest to the camera are plain.
- 15 house designs are not many for 102 houses, and you can find the repeats.
- All the smoke leans the same way.
- The smoke casts no shadows.
- It is a still. Nothing in it moves.
