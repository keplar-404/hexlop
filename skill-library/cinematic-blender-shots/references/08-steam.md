# Chapter 8: Steam

**By the end of this chapter you will have three plumes of steam rising from your own rooftops. You will also know how the film's eleven were simulated, placed, lit and laid over the picture.**

*Work in `~/my-shot`. Lost on a word? [Glossary](glossary.md). New terminal window? [Paste this first](00-start-here.md#every-new-terminal-window).*

Steam looks easy. It is a white puff. Every beginner scene has one, and every beginner's puff looks like a cotton ball glued to a chimney. Ours did too. It took four versions to get it right.

![An early steam test next to the final frame: thin plumes on bare roofs, then fuller plumes with torn edges on dressed roofs](../media/steam_before_after.jpg)

On the left, an early test: small smooth plumes on bare roofs. On the right, the same roofs in the film.

## Words you will meet

- **Simulation:** the computer works out, frame by frame, how the smoke moves. Blender's tool for it is called Mantaflow.
- **Domain:** the invisible box the smoke lives in. Smoke that leaves the box is gone.
- **Voxel:** a 3D pixel. A tiny cube of space with a number in it: how much smoke is here?
- **Bake:** run the simulation and save every frame to disk. The files end in `.vdb`.
- **Pass:** one render of part of the scene. Another program lays the passes over each other.
- **Holdout:** a material that cuts a hole in the picture. Whatever is behind it stays hidden, and the pixel stays empty.

## Why steam gets its own pass

1. **Time.** The steam pass costs about 15 seconds a frame. The city costs about 4 minutes. If the steam is wrong, you repeat the cheap part.
2. **Freedom.** You can move it, thin it or bake it again without touching one of the 240 expensive frames.

The price: steam casts no shadows on the roofs and gets no light bounced off them. It does get the sun, the sky and the shadows of the buildings. You have to know what to look for to miss the rest.

## Your turn: three plumes in ten minutes

You need the file `pipeline/cams.npz`, which says where the camera is. The four finished frames in [chapter 0](00-start-here.md) made it for you.

**1. Bake one small plume.** Variant 1, at half the film's resolution:

```bash
cd ~/my-shot
mkdir -p fx/cache
( . ./env.sh; lock; "$BLENDER" -b --factory-startup --python fx/steam_sim.py -- 1 64 430 ) 2>&1 | grep BAKED
```

The three numbers are the variant, the size of the box in voxels and the number of frames. It takes about two minutes, uses about 630 MB of disk and ends with `BAKED 1 129.8 s`. The folder `fx/cache/v1/noise` now holds 430 files.

**2. Say where the steam comes out.** Create `steam.json` in `~/my-shot`:

```json
[
  {"variant": 1, "at": [-32.5, 184, 28.9], "scale": 0.9, "density": 2.0},
  {"variant": 1, "at": [38.2, 79.8, 99.3], "turn": 35, "scale": 0.9, "offset": 45, "density": 2.0},
  {"variant": 1, "at": [41.8, 125.3, 74.3], "turn": 10, "scale": 0.8, "offset": 70, "density": 2.0}
]
```

Those are the fans of three cooling towers: the one on your own block from chapter 5, and two on the starter street. All three plumes come from the same bake.

**3. Render the city and the steam, one frame of each:**

```bash
./assemble.sh cinematic_city.blend
./pass.sh cinematic_city.blend beauty --w 1280 --spp 32 --frames 120 --out out/beauty
./pass.sh cinematic_city.blend steam --w 1280 --spp 56 --frames 120 --out out/steam
```

**4. Lay one over the other:**

```bash
python3 pipeline/comp.py out/beauty out/final --steam out/steam --frames 120 --bits 8
```

Open `out/final/comp_0120.png`:

![Three plumes rising from the cooling towers of the starter street, with the cars and people of chapter 7 below](../media/ch08_your_steam.jpg)

Steps 3 and 4 took us less than a minute. The black beyond the buildings is the world without haze. That is the next chapter.

**The numbers in `steam.json`.** Only `variant` and `at` are required.

| Name | Means | If you leave it out |
|---|---|---|
| `variant` | Which bake. 0 is a big fan, 1 is a small vent | required |
| `at` | The vent: x, y, z in metres | required |
| `turn` | Degrees around the vertical, so plumes lean in different directions | 20 |
| `scale` | Size | 0.6 |
| `offset` | Start this many frames later into the bake, so that plumes are out of step | 20 |
| `density` | Thickness. The film uses 0.4 (wisps) to 1.3 (a thick column) | 1.0 |

Give neighbours a different `turn`, `scale` and `offset`. The film has eleven plumes and only two bakes, and nobody can tell. Keep `offset` at 80 or less. The last frame of the film would otherwise ask for a frame that was never baked.

### Put it in the whole film

`NO_STEAM=1` in chapter 0 switches the steam off. So leave it out, both times:

```bash
rm -rf render/beauty_w1280_p0 render/steam render/final
./assemble.sh cinematic_city.blend
( . ./env.sh; lock; "$BLENDER" -b --factory-startup --python pipeline/cam_export.py )
./pass.sh cinematic_city.blend sunmap --w 8192 --out render/sun
./render_all.sh 1280 32 0
./follow.sh render/beauty_w1280_p0 render/final
python3 verify.py 240 render/final
./encode.sh render/final my_steam_film
```

The steam is always rendered 2560 wide, so it adds time. For one quick look with haze, grade and steam together: `STEAM=1 ./look_test.sh steam1 1280 32`.

**Only a still, with smoke from chimneys?** Then you need no bake at all. [The village](../examples/village/README.md) has a smoke that is drawn and not simulated. It looks right and stands still.

## The four versions

**Version 1 hit the wall.** The first simulation had a wind of 3.2. That sounds like a light breeze. It blew the smoke flat, sideways, into the wall of its box. *Start with a small wind. The film uses .50 and .62.*

**Version 2 was cotton wool.** With less wind and more lift the plume had a lovely shape and the texture of a pillow. A simulation saves two sets of voxels: a coarse one called `density`, and a fine one called `density_noise`. We had loaded the coarse one, which is too blocky for a thin wisp. *Use `density_noise`.* Its voxels are about 6.6 cm.

**Version 3 had torn edges.** On top of the fine voxels, the material now has an **eraser**: a cloudy pattern that eats the thin smoke first and leaves the thick core. That is what real steam does. Thin steam is the first to vanish.

**Version 4 was already there.** If you play a bake from its first frame, the plume grows out of the vent as if somebody had just switched it on. In a city, nobody has just switched it on. So we baked 430 frames and start at least 110 frames in. In frame 1, every plume is fully grown.

<a id="step-2-bake"></a>

## The full-quality bake

For a real shot, bake both variants at the film's settings:

```bash
./fx/bake_all.sh
```

It takes about 30 minutes for each of the two on our laptop's processor, and ends with a `BAKED` line for each. It replaces the small bake. If a line is missing, read `fx/cache/bake_0.log` and `bake_1.log`.

Do not run it during a render. This is the one script that does not wait its turn for the render lock. We measured what happens: a frame that takes 30 seconds on a quiet machine took 60 during a bake.

**To try a setting first,** add a name at the end. The test goes into its own folder (here `fx/cache/test0`) and leaves your real bake alone. 60 small frames took us 13 seconds:

```bash
( . ./env.sh; lock; "$BLENDER" -b --factory-startup --python fx/steam_sim.py -- 0 64 60 test ) 2>&1 | grep BAKED
```

The settings are near the top of `fx/steam_sim.py`:

```python
0: dict(size=(16,11,18), r=1.25, vel=4.2, wind=.62, flick=.5, seed=3),    # big fan exhaust
1: dict(size=(13,9,15),  r=.62,  vel=5.0, wind=.50, flick=.7, seed=11),   # stack / vent
```

`size` is the box in metres and `r` the radius of the vent. `vel` is how fast the steam leaves, in metres a second. `flick` makes it uneven, so it comes in puffs. There is a third variant, a wide lazy leak, that the film does not use.

<details><summary>The solver settings, in plain words</summary>

| Setting | Film | What it does |
|---|---|---|
| `resolution_max` | 128 | Voxels along the longest side of the box |
| `use_noise`, `noise_scale` | on, 2 | Makes the second, fine set of voxels, twice as fine |
| `noise_strength` | 1.6 | How wild the added wisps are |
| `alpha`, `beta` | .35, 1.5 | How strongly smoke and heat rise. Raise `beta` for more lift |
| `vorticity` | .18 | Keeps small swirls alive |
| `dissolve_speed` | 78 | Smoke fades with age, or the box fills up |
| `use_collision_border_*` | all off | Smoke leaves the box and does not bounce off its walls |
| `use_adaptive_domain` | off | The box keeps its size, so that plumes can be placed |

The wind also gets a new strength every 30 frames (gusts), and the vent a new output every 8 frames (puffs).

</details>

## Two traps in the placement code

**The zero point of a baked plume is the corner of its box, not the vent.** Place it without correcting that and the steam comes out of thin air, half a box away. `fx/steam.py` does the correction for you, with the plume's turn and scale worked in. If you write your own placement, or drag a `.vdb` file into Blender by hand, this is what you will meet.

**No bake, no steam.** If the files are missing, the steam pass stops and says `Error: no baked steam for variant 1`. It used to carry on without a word, and you found out when the film had no steam.

## The material: a fine grid and an eraser

Two lines of arithmetic make the steam:

```
eraser   =  (cloudy pattern - .39), never below 0, x .84
density  =  (fine voxels - eraser), never below 0, x 3.4 x your density / scale
```

Take a point where the eraser says .3. If the smoke there is thin, .1, the result is below zero, so the smoke is gone. If it is thick, .9, most of it stays. That is a torn edge.

The cloudy pattern drifts upward and sideways with the plume. If it stood still, the steam would slide through a fixed stencil.

The division by the scale is worth stealing. Make a plume twice as big and light has to pass through twice as much steam, so it looks twice as thick. Dividing keeps the look.

## The black steam bug

The first steam pass had plumes with **black** undersides. Steam in the shade of a tower should be a soft blue-grey.

We had an explanation ready. In this pass the whole city is holdout, and a hole in the picture sends no light back up. So we gave the steam a faint blue-white glow of its own, .045 times its density. The black was gone, and that is the steam in the film.

The explanation was true, and it was the smaller half. Afterwards a test showed the bigger one: **bounces**. Steam is bright because light scatters inside it many times before it comes out. To save time, this pass lets light scatter only twice.

![The same plume three times: dark undersides at 2 bounces, soft grey with the added glow, and the same soft grey with 12 bounces and no glow at all](../media/ch08_steam_bounces.jpg)

Left: 2 bounces, no glow. Middle: the film, 2 bounces and the glow. Right: 12 bounces and no glow. We rendered frame 120 of the film all three ways. The darkest quarter of the steam is about twice as bright with 12 bounces as with 2, which is about what our glow had faked. And the time? 19 seconds instead of 16.

So your own project does it the honest way from the start. Look in `shot.json`:

```json
"steam": {"bounces": 12, "glow": 0}
```

The film has no such line, so it keeps its 2 and its .045. If you change these numbers, delete the old steam frames first, because finished frames are skipped.

## The film's steam pass

You do not normally start it yourself. `render_all.sh` does, after the first quarter of the city frames, so that you can look at the steam early. This is the command inside:

```bash
./pass.sh cinematic_city.blend steam --w 2560 --spp 56 --seed 3 --frames 1-240 --out render/steam
```

It is 2560 wide, a third of the final 7680. Steam is soft and does not need more. At about 15 seconds a frame, the whole film takes about an hour.

What `render_pass.py` does differently for steam:

1. It adds the plumes. They are not in the main `.blend`.
2. It turns every other material into a holdout. Buildings, cars and people still hide the steam behind them and still throw shadows on it, but they are not drawn.
3. It makes the background transparent.

**Look at two frames before you leave it running.** `--png` writes a picture you can open:

```bash
./pass.sh cinematic_city.blend steam --w 1280 --spp 24 --frames 1 --png --out out/steam_try
```

Frame 1 matters most, because of version 4.

## Laying it over the picture

`pipeline/comp.py` cleans the steam with the denoiser, enlarges it to the size of the picture and then does one sum for every pixel:

```
new picture  =  old picture x (1 - how solid the steam is)  +  steam
```

This happens **after** the city is denoised and **before** the haze, so the haze lies over the plumes too. It is measured to the surface behind them, which is fine for thin haze and has a limit that [chapter 9](09-haze-and-grade.md#what-this-trick-cannot-do) explains.

## What goes wrong

| You see | Cause | Fix |
|---|---|---|
| Smoke runs flat into an invisible wall | Too much wind | `wind` about .5 to .6 |
| Cotton wool | The coarse `density` voxels | `density_noise`, plus the eraser |
| Plumes grow out of nothing at frame 1 | The bake is played from its start | Bake 430 frames and start 110 in (`fx/steam.py` does) |
| A plume half a box away from its vent | The zero point is the corner of the box | Let `fx/steam.py` place it |
| A plume disappears near the end of the shot | `offset` is too big for the bake | 80 or less for 240 frames |
| `no baked steam for variant` | No bake | `./fx/bake_all.sh`, or the small bake above |
| Black undersides | Only 2 volume bounces, and holdout gives no bounced light | 12 bounces (`"steam"` in `shot.json`), or a small glow |
| Everything is twice as slow | A bake and a render at the same time | One after the other |

## Checklist

- [ ] `fx/cache/v1/noise` holds 430 files
- [ ] Your vents are in `steam.json`, each with its own `turn`, `scale` and `offset`
- [ ] Frame 1 shows plumes that are already grown, sitting on their vents
- [ ] The edges are torn and the undersides are grey, not black
- [ ] You can tell the story of the four versions: wind, cotton, torn edges, already there

Next: [Chapter 9, Haze and grade](09-haze-and-grade.md)
