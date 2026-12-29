# Chapter 0: Start here

**By the end of this chapter you will have a picture that your own computer made, then a ten second film that nobody else has. If you want them, you will also have the film's whole city and the Claude Code skill.**

*Lost on a word? Terms are explained where they first matter, and all of them are in the [glossary](glossary.md).*

![Ten seconds over a sunlit Midtown avenue](../media/hero.webp)

## What this guide is

In one evening, Claude (Opus 5.5 at High effort, with ultracode) built the ten second shot above, directed by the repository owner. It rendered overnight and into the next afternoon. The film is 7,680 x 3,216 pixels (true 8K, wide) and 240 frames long. Its 7,496,077 triangles, 1,311 people and 150 vehicles were all made by Python code, on a MacBook Air with no fan. Nothing was downloaded: no models, no texture packs, no stock people.

This guide tells the story in the order we did it, including the parts that went wrong. It is a recipe, so small steps are written down too, because most failures in a project like this come from a skipped small step. It is also an explanation, so every idea comes before the code that uses it.

The shot recreates the composition of ["CINEMATIC CITY" by Abrar Ahmed](https://www.youtube.com/watch?v=4nPSwmwsa7g) (wired_sloth). That one was modelled over about nine days and composited in Nuke. Ours is a different piece of work, built the other way round, with code. Go and watch the original first. [Chapter 1](01-study-the-reference.md) says exactly what we took from it and what we did not.

## What you will have tonight

| The first picture (Step 5) | The same street, finished |
|---|---|
| ![The first preview of the starter project](../media/first_preview.jpg) | ![The starter project, with the haze and the grade added](../media/starter_project.jpg) |

After that you turn three dials, add some cars, and let the computer render a film of your own while you do something else. Most of the waiting before the first picture is downloading.

## What you need

| Thing | What it does here |
|---|---|
| Blender 5.3 or newer | Builds the scene and renders it. The part that makes the realistic pictures is called Cycles: it follows light rays around the scene |
| Python 3, with numpy, scipy and OpenImageIO | Measures, makes the surfaces, adds the haze and the colour |
| ffmpeg | Takes videos apart and puts them together |
| git | Fetches this repository |

All four are free. Steps 1 to 4 install them.

**What we tested:** one machine, a MacBook Air M5 with 16 GB of memory, Blender 5.3.1. That is all. The scripts were written with Linux in mind, but nobody has run them there. On Windows they do not work in PowerShell. You have two choices. Without commands: download the [finished scene](https://github.com/Prithvi-Web/cinematic-city-blender/releases/latest/download/Cinematic_City_Blender.zip), open it and press F12. With commands: WSL, Microsoft's Linux inside Windows, gives you the bash shell that the scripts want. Nobody has tried that yet. If something breaks, treat it as a normal bug hunt and tell the next person what you found.

**How much computer:** everything in this chapter runs on a modest laptop. The expensive part is the final render, and you choose its size. Our 8K film took about 4 minutes a frame, 17 and a half hours in all, and had about 7 GB of graphics memory in use while it rendered. On a 16 GB laptop that is tight. So for comfort, as an estimate, plan on 8 GB of graphics memory and 16 GB of system memory for 1080p or 4K, and 12 GB and 32 GB for 8K. Yours tonight will be much smaller.

## Step 0: open a terminal

A terminal is a window where you type commands instead of clicking. On a Mac, press Cmd + Space, type `Terminal` and press Enter.

Paste a line, press Enter, and wait until the prompt (the short line that ends in `%` or `$`) comes back. No message usually means it worked. Some steps are silent for a minute or two. That is normal.

On a Mac, paste this first, in every new terminal window:

```bash
setopt interactive_comments
```

The grey notes after a `#` in our commands are for you, not for the computer. Without this line the Mac's terminal does not know that.

Sometimes a chapter says "save this as `assets/something.py`". Use an editor for plain text, such as the free VS Code. (TextEdit works too, after Format, Make Plain Text. Its normal files are not plain text, and Python will complain.)

## Step 1: install Blender

1. Download Blender 5.3 or newer from https://www.blender.org/download/.
2. On a Mac, drag `Blender.app` into your Applications folder.
3. Open it once by hand, see that it starts, and quit it.

The scripts find Blender by themselves. If one ever says `Blender not found`, tell it where to look with `export BLENDER=/path/to/blender`, using your real path.

## Step 2: install Python and three packages

Download Python 3.13 from https://www.python.org/downloads/ and run the installer. Version 3.13 is what we used, and it is also the version inside Blender 5.3, which helps if a package gives trouble. Open a new terminal window and type:

```bash
python3 -m pip install numpy scipy OpenImageIO
python3 -c "import numpy, scipy, OpenImageIO; print('ok')"
```

**How you know it worked:** the last line says `ok`.

**If pip says `externally-managed-environment`,** your Python does not want packages added to it. Give this project a box of its own:

```bash
python3 -m venv ~/.venvs/cinema
source ~/.venvs/cinema/bin/activate
export PYTHON="$HOME/.venvs/cinema/bin/python"
python3 -m pip install numpy scipy OpenImageIO
```

Run the second and third lines again in every new terminal window. From then on `python3` means the Python inside the box, and every command in this guide works as written.

**If only OpenImageIO fails,** carry on. Our scripts can borrow the copy inside Blender, as long as your Python is 3.13.

## Step 3: install ffmpeg

On a Mac, install Homebrew first: go to https://brew.sh, copy the one line at the top, paste it into the terminal, and follow what it says at the end. Then:

```bash
brew install ffmpeg
ffmpeg -version
```

On Linux, use your package manager.

**How you know it worked:** it prints a version number. The surface maker in Step 5 uses ffmpeg to write its pictures, so if that step fails, look here first.

## Step 4: get the repository

Type `git --version`. If a Mac offers to install developer tools, say yes and wait until it is done. Then:

```bash
cd ~
git clone https://github.com/Prithvi-Web/cinematic-city-blender
cd cinematic-city-blender
export REPO="$PWD"
```

`cd` means "go into this folder". The last line remembers where the repository is, because later commands need to find their way back. In a new terminal window, run `cd ~/cinematic-city-blender` and the last line again.

If your own paths have spaces in them, put them in quotes, every time. Most "file not found" errors are an unquoted space.

## Step 5: your first picture in five minutes

```bash
skill/cinematic-blender-shots/scripts/new_shot.sh ~/my-shot
cd ~/my-shot
python3 lib/textures.py
./preview.sh example_block out/first.png --shot 5
```

1. `new_shot.sh` makes a project folder of your own, with all the tools and a small street corner to start from. Break anything you like in there, the original stays safe.
2. `cd` goes into it. You will work here from now on.
3. `lib/textures.py` makes the surfaces: brick, stucco, asphalt, rust and so on. About a minute. One line per surface.
4. `preview.sh` builds the street corner and renders it as the camera sees it at second 5.

The first render on a Mac is slow once, while the graphics chip prepares its programs. Ours took 126 seconds, and the same picture then took 2.4. Do not interrupt it.

**How you know it worked:** the output has a line that starts with `BUILD` and ends with `unique_tris=582,652`, then a line that starts with `RENDER`. Now open `out/first.png`. (Your `my-shot` folder is in your home folder. In the Mac's Finder, Cmd + Shift + H takes you there.) It should look like the left picture at the top of this chapter. The black around the ground is correct: nothing is built there.

### Every new terminal window

A new window remembers nothing. Paste this first, every time:

```bash
setopt interactive_comments
[ -f ~/.venvs/cinema/bin/activate ] && source ~/.venvs/cinema/bin/activate && export PYTHON="$HOME/.venvs/cinema/bin/python"
export REPO="$HOME/cinematic-city-blender"
cd ~/my-shot
```

(Not on a Mac? Leave out the first line.)

### Go all the way: four finished frames

The preview proves that Blender works. This proves the rest: the final render, the haze, the colour and the checker. Chapters 9 to 12 explain every line. For now, just paste them, still inside `~/my-shot`:

```bash
./assemble.sh cinematic_city.blend
( . ./env.sh; lock; "$BLENDER" -b --factory-startup --python pipeline/cam_export.py )
./pass.sh cinematic_city.blend sunmap --w 8192 --out render/sun
FRAMES=4 NO_STEAM=1 ./render_all.sh 1280 32 0
FRAMES=4 NO_STEAM=1 ./follow.sh render/beauty_w1280_p0 render/final
python3 verify.py 4 render/final
```

1. Build the scene file. Keep this name, because `render_all.sh` looks for it.
2. Write down where the camera is on every frame. The haze needs it.
3. Make a shadow map: a picture of which places the sun can see. The light shafts need it.
4. Render 4 frames, 1280 pixels wide, 32 samples. It prints nothing while it works. Its diary is `render/log_p0.txt`.
5. Add the haze and the colour. It says `graded 1` up to `graded 4`.
6. Check every frame.

All six lines together took us about a minute and a half. The last one must say `size (1280, 536)` and `frames 4 bad []`. Now open `render/final/comp_0001.png` and compare it with the right picture at the top. That is the whole machine, from code to finished frame.

### When a script seems stuck

Only one Blender runs at a time. If you start a second script, it waits for its turn, silently. So a script that seems stuck is usually queueing. `LOCK TIMEOUT` means another render is still running: wait, then run the same line again. [Chapter 4](04-the-brief.md#the-render-lock) explains the trick, and why thirteen artists needed it.

## Make it yours: a ten second film tonight

You now own four nearly identical pictures of an empty street. Time to make some choices.

![One street, four ways: low golden sun, thick fog, the camera down in the street, and six vehicles driving through](../media/make_it_yours.jpg)

### Turn three dials

First keep the originals. You will want them back for the later chapters:

```bash
cp shot.json shot_start.json; cp look.json look_start.json
```

Everything about the mood is in two small text files in your project. `shot.json` holds the camera, the sun and the list of things to build. `look.json` holds the fog and the colour. Open them in your text editor and change only the numbers named here.

| Try | In this file | Change |
|---|---|---|
| 1. Low golden sun | `shot.json`, the line `"sun"` | `"elevation": 10.0` and `"color": [1.0, 0.62, 0.32]` |
| 2. Thick fog | `look.json`, the line `"haze"` | `"dens": 0.003` (it was `0.0009`) |
| 3. Camera down in the street | `shot.json`, the line `"camera_keys"` | The whole line, to the one below |

```json
  "camera_keys": [ {"at": 0, "loc": [2, 40, 30], "look": [0, 220, 12]}, {"at": 1, "loc": [2, 110, 22], "look": [0, 290, 12]} ], "lens": 32, "ease": false,
```

The air has a light of its own, and it does not follow the sun by itself. So for dial 1, also add `"sun": [3.35, 2.40, 1.55],` inside `"haze"` in `look.json`, and the air turns golden too. (We learned that after taking the first picture above. Its fog is still grey.)

A message with `JSONDecodeError: ... line 8` means that a comma, a quote or a bracket is missing on that line or on the one above.

After each change, look at one finished frame. The three words after the script are a name of your choice, the width and the samples:

```bash
./look_test.sh mine1 1280 32            # after changing the sun: renders again, about half a minute
KEEP=1 ./look_test.sh mine2 1280 32     # after changing only look.json: keeps the render, redoes fog and colour, about ten seconds
./look_test.sh mine3 1280 32            # after changing the camera
```

The pictures land in `out/`, and show the middle of the film. In ours, we put the fog back to `0.0009` before trying the third dial, because thick fog at street level hides the street.

The third dial is worth a closer look, because it is your whole camera. There are two keys: `"at": 0` is the start of the film and `"at": 1` is the end. `loc` is where the camera is and `look` is the point it looks at. Each is three numbers in metres: right, along the street, up. So this camera starts 30 metres up, sinks to 22, and flies 70 metres down the street in ten seconds. Change them and fly somewhere else.

(If you come back here after [chapter 2](02-matchmove.md), note that a solved camera in `matchmove/solve.json` wins over `camera_keys`.)

### Add six vehicles

An empty street looks like a model. [Chapter 7](07-life.md#your-turn-six-cars-in-five-minutes) starts with a small file that puts two taxis, a van, an SUV and two buses on the road. It takes about five minutes. Do only that first section, add `"my_cars"` to `modules` in `shot.json` as it says, and come back. The fourth picture above is the result.

### Render it

Once, before a new film, throw away the four old test frames. Finished frames are never rendered twice, so they would stay in your film with the old look. (`rm -rf` deletes without asking. Run it only inside `~/my-shot`.)

```bash
rm -rf render/beauty_w1280_p0 render/final
```

Then:

```bash
./assemble.sh cinematic_city.blend
( . ./env.sh; lock; "$BLENDER" -b --factory-startup --python pipeline/cam_export.py )
./pass.sh cinematic_city.blend sunmap --w 8192 --out render/sun
NO_STEAM=1 ./render_all.sh 1280 32 0
NO_STEAM=1 ./follow.sh render/beauty_w1280_p0 render/final
python3 verify.py 240 render/final
./encode.sh render/final my_first_film
```

These are the six lines from before, with two differences. `FRAMES=4` is gone, so it makes all 240 frames. The last line turns them into a film.

Then leave it alone for about an hour. Ours took 16 minutes to render (4 seconds a frame) and about 40 to add the haze and the colour (7 seconds a frame when nothing else was running, up to 40 when the laptop was busy). `render_all.sh` prints nothing. `follow.sh` counts along: `graded 1`, `graded 2`.

Is it alive? Open a second terminal window and type `cd ~/my-shot && ./status.sh`. The `beauty` number should grow.

You can stop it with Ctrl + C. To go on, paste only the line that was running and the lines below it. Never the `rm -rf` line: that one deletes your finished frames. Keep the laptop plugged in and the lid open.

Impatient? Two seconds are 48 frames. Put `FRAMES=48` in front of both `NO_STEAM=1`, and write 48 instead of 240 after `verify.py`.

**How you know it worked:** `verify.py` ends its second line with `bad []`, and the folder `delivery/` holds two films. `my_first_film_FULLRES_hevc10.mp4` is your film at its true size. `my_first_film_4K_h264.mp4` plays on almost anything. Do not let its name flatter you: your film is 1280 pixels wide, and that file is only enlarged.

![Our own try: low sun, the camera flying down the street, six vehicles](../media/first_film.webp)

This is ours, made with these commands. (Our six vehicles are not quite the same six as in chapter 7. The white behind the street is haze with nothing built behind it. That is normal.)

Yours will be yours. Change one dial, run both blocks again, and it is a different film.

**Before chapters 5 to 9,** save your film's settings and go back to the starter street, or your pictures will not look like ours:

```bash
cp shot.json my_film_shot.json; cp look.json my_film_look.json
cp shot_start.json shot.json; cp look_start.json look.json
```

To return to your film, copy them the other way.
 When you want buildings of your own in it, go to [chapter 5](05-modelling-detail.md). When you want to copy the camera of a real clip, go on to chapters 1 and 2. For other places, moods and seasons, [chapter 13](13-make-your-own.md) has recipes.

## Step 6: rebuild the film's city

This gives you the film's own scene to poke at, and it takes about 90 seconds:

```bash
cd "$REPO/source"
python3 lib/textures.py
./assemble.sh cinematic_city.blend
```

The first script makes the surfaces, about 50 seconds. The second builds 15 modules, one Python file for each part of the city, and prints a line for each. It ends like this:

```
[scene] TOTAL unique tris 7,496,077  objects 5454  images 37 = 775 MB
SAVED
```

**How you know it worked:** exactly 7,496,077 triangles. The city is deterministic, which means that the same code always builds the same thing. A lower number means a module failed: look for `!!! MODULE ... FAILED` higher up.

("Unique" because repeated things, such as people and leaves, are many copies of one shape. The computer stores each shape once. [Chapter 5](05-modelling-detail.md) shows how.)

Open `source/cinematic_city.blend` in Blender and press Numpad 0 to look through the camera, or use the menu View, Cameras, Active Camera. It opens in plain grey. That is normal, and the front page shows how to get colour. Two things are missing, both on purpose: the steam is its own simulation ([chapter 8](08-steam.md)), and the haze and colour are added after the render ([chapter 9](09-haze-and-grade.md)).

## Step 7: install the skill

Skip this if you do not use Claude Code. The guide works by hand.

The skill is a package that Claude Code reads when you ask for a shot like this one: the method, the tools, the chapters and the film's source code. Install it from the top folder of the repository:

```bash
cd "$REPO"
./install.sh
```

It copies everything to `~/.claude/skills/cinematic-blender-shots`. If an older version is there, it is moved aside first, and the script tells you where. It ends with `Installed to ...`. Then open Claude Code and say what you want:

> Use the cinematic-blender-shots skill. Recreate this clip in Blender, true 4K, 10 seconds: `~/Desktop/harbour.mov`

For the same result as this film, run Claude Opus 5.5 at High effort with ultracode. Smaller settings work too, with fewer artists and less checking.

## Where things are

```
cinematic-city-blender/
  docs/               this guide, the glossary, and the real brief we gave the artists
  media/              every picture in the guide, plus the practice clip for chapter 2
  source/             everything that built the film
    assets/           one Python file per part of the city
    lib/              the tools they share: mesh builder, materials, surfaces, camera
    pipeline/         haze and colour
    fx/               steam
    *.sh, *.py        build, preview, render, grade, check, encode
  skill/              the Claude Code skill, and new_shot.sh from Step 5
  examples/           two more shots, made with the skill: a harbour and a snowy village
```

The reference film itself is not in the repository, because it is not ours. `media/practice_clip.mp4` is our own finished film. We use it for practice because we know its true camera, so you can check your answers.

Not sure where to go next? The front page has a table of goals and chapters.

## Honest expectations

- **A film like the one you just made:** an evening.
- **A city as dense as ours:** about two hours of 13 AI artists working side by side, an hour of review and repairs, and 17 and a half hours of rendering. With fewer artists it takes longer, not worse.
- **Every detail you add costs memory and render time.** The guide shows where it pays and where it does not.
- **Our film is not perfect.** Chapter 14 has the [honest list](14-mistakes.md#what-is-still-less-than-perfect). Each line is a good place for you to do better.

## Checklist

- [ ] Blender 5.3 or newer opens
- [ ] `python3 -c "import numpy, scipy, OpenImageIO; print('ok')"` prints `ok`
- [ ] `ffmpeg -version` prints a version
- [ ] `out/first.png` looks like the first picture
- [ ] The four-frame chain ended with `frames 4 bad []`
- [ ] You turned at least one dial and saw the picture change
- [ ] `delivery/` holds a film that is yours
- [ ] Optional: the city rebuilt with exactly 7,496,077 unique triangles
- [ ] Optional: `./install.sh` printed `Installed to ...`

Next: [Chapter 1, Study the reference](01-study-the-reference.md)
