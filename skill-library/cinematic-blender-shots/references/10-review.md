# Chapter 10: Review

**By the end of this chapter you will have a ranked list of the faults in your shot, the fixes for them, and a draft of the whole move that shows nothing flickers or pops.**

*Work in the project folder: `~/my-shot`, or `source/` for the film itself. Lost on a word? [Glossary](glossary.md). New terminal window? [Paste this first](00-start-here.md#every-new-terminal-window).*

By this point you have built a lot. You have also looked at it a lot, which is exactly the problem. After a few hours your eyes stop seeing a floating steel strut and start seeing "the scene". This chapter is the cure: make the picture big, cut it into pieces, and give each piece to someone who has never seen it.

## Why previews lie

Every preview during the build was 1000 to 1400 pixels wide. The final frame is 7680. A fault that is 6 pixels tall in a preview is 40 pixels tall in the final, and a fault the size of a crisp packet is not in the preview at all.

So at 21:01 we rendered the first true 8K frame, opened it at actual pixels, and the faults fell out. Dead LED pixels on a billboard that looked like dirt. Film grain in blocks 4 pixels wide. A steel strut floating in mid air. We had looked at hundreds of small pictures and seen none of them.

The rule from that evening: **judge the actual pixels of the final size. Never judge a preview.**

## Step 1: render one true frame

You want one frame at the final size, graded, from the middle of the move.

```bash
./pass.sh cinematic_city.blend beauty --w 7680 --spp 64 --min 24 --frames 120-120 --out out/qa_frame
```

- `pass.sh` runs one Blender job and makes it wait its turn ([the render lock](04-the-brief.md#the-render-lock)).
- `beauty` is the normal picture. It is saved as an EXR file that also holds the extra layers the denoiser needs.
- `--w 7680` is the width. The height follows from the shape of your shot, so you get 3216.
- `--spp 64` is samples per pixel: more means less noise and more time. `--min 24` is the least any pixel gets.
- `--out out/qa_frame` is the folder. The file is called `beauty_0120.exr`.

Ours took 477 seconds, so go and make tea. Then grade it, which means: remove the noise, add the haze, add the colour, and write a 16-bit PNG.

```bash
python3 pipeline/comp.py out/qa_frame out/qa_comp --frames 120 --sun render/sun
```

This needs two files that [chapter 11](11-final-render.md#part-c-before-you-launch-the-pre-flight) makes with one command each: the camera for every frame (step C3) and the sun map (step C4). No sun map yet? Add `--nohaze` and review without haze, but come back for it. "Haze too thick near, too thin far" was one of our real faults.

**How to know it worked:** `out/qa_comp/comp_0120.png` is 7680 by 3216 pixels.

## Step 2: cut it into tiles

An 8K picture does not fit on a normal screen at 100 percent. Shrink it to fit the window and you are looking at a preview again. So cut it up:

```bash
python3 check.py tiles out/qa_comp/comp_0120.png qa/tiles
```

You get 12 tiles of 1920 by 1072: 3 rows of 4. A 4K frame gives 4 tiles. Each is named by its row and column, so when a reviewer says "tile r1_c2, box 400,300,200,150", anyone can find it.

A reviewer needs something to compare with. Cut the reference into the same grid:

```bash
python3 check.py tiles refs/ungraded.png qa/ref_tiles 4x3
```

These pieces are smaller and softer than yours. They are for composition and colour, not for sharpness. Trim any black bars off the reference first ([chapter 1](01-study-the-reference.md#step-2-cut-the-baggage-off)), or the tiles will not line up.

## Step 3: the reviewers

We used four reviewer agents. Each got five or six tiles and the matching pieces of the reference, so several tiles had two readers. That is deliberate. Two people looking at the same patch notice different things.

The line that matters most in the prompt is **report only what you see and traced to code.** "The bricks feel flat" gives the fixer nothing. "The brick on tile r1_c2 is one flat colour, because this material ignores the per-part random number" is a ten minute job.

Copy this prompt and fill in the angle brackets:

```text
You are a picture reviewer for a Blender shot. You review ACTUAL PIXELS, not
previews. Open each tile in <qa/tiles> that is assigned to you, at 100 percent,
using the Read tool so you really see it. Open the matching reference tile in
<qa/ref_tiles> next to it.

Your tiles: <r0_c0, r0_c1, r1_c0, r1_c1, r2_c0>

For every fault, write one entry with ALL of these:
  1. tile name
  2. pixel box inside the tile: x,y,width,height
  3. approximate world position in metres (use the plan views or the layout
     table in BRIEF.md)
  4. what is wrong, in one plain sentence, and what the reference shows instead
  5. the cause IN THE CODE: the file and the function or material responsible
  6. severity 1 to 5 (scale below)
  7. a concrete fix: the number or the line to change

Severity:
  5 = the first thing anyone sees; breaks the illusion or the composition
  4 = obvious at normal viewing size
  3 = obvious when you look at the area for a moment
  2 = visible only at 100 percent when you hunt for it
  1 = a nitpick

Rules:
  - Report only what you see AND traced to code. No guesses about code you did
    not open. No "might be".
  - Compare with the reference for colour, brightness, density and layout.
  - Look for: floating or intersecting parts, repeated patterns, empty areas
    that should have life, wrong scale, materials that read as the wrong
    substance, noise or blocks from grain and denoising, haze that is too
    thick or too thin, signs and screens with dead or odd pixels.
  - Do not fix anything. Do not render anything. Only look and report.
End with a list sorted by severity, highest first.
```

Ours found 50 faults, 45 of them severity 3 or more.

## What the faults looked like

None of these is a missing feature. Every one was there, and slightly wrong.

- **Tower ribs so deep they hid the glass.** The tower read as brown instead of blue.
- **A dark tower standing 29 m too far forward**, hiding half of the burger sign.
- **Sunlit brick that read as varnished plywood.**
- **An empty pedestrian street.**
- **A steel strut floating in mid air.**
- **Dead LED pixels** that looked like dirt.
- **Haze too thick near the camera and too thin far away.**
- **Film grain enlarged as 4 pixel blocks.**
- **Pigeons in rows.**

![The left tower before the review (ribs too deep, glass reads brown) and after (glass moved 0.5 m forward, blue film added)](../media/mistake_tower_glass.jpg)

Same building, same light. We moved one layer half a metre and gave it a blue film. In a 1200 pixel preview nobody would have found it, because at that size the ribs are a texture.

## Step 4: the fixers

Put all the entries in one list, sort by severity, then group them by the code file that owns each fault. We used four fixer agents, each with a few files.

A fixer has one rule that saves a lot of wasted work: **confirm first.** Reviewers can misread a shadow or blame the wrong object. So the fixer must see the fault in a close-up before touching any code.

```text
You are a fixer for a Blender shot. You own ONLY these modules: <tower.py, signs.py>.
You do not edit any other file.

Your list of faults: <paste the entries for your modules>

For each fault:
  1. CONFIRM it. Run a close-up preview of the area, for example
       ./preview.sh <module> out/check_<n>.png --crop x,y,w,h --w 1400
     Read the picture. If you cannot see the fault, mark it NOT CONFIRMED and
     go to the next one.
  2. Fix it in the code. Prefer the cause the reviewer named, but check it.
  3. Preview again. Read the picture. Compare with the reference tile.
  4. Mark it FIXED, PARTLY FIXED or NOT FIXED, and say what you changed.

Rules:
  - One Blender at a time: only ever start Blender through ./preview.sh.
  - Never kill a process you did not start.
  - Keep the module under its triangle and build time budget.
  - Be honest. A fault you could not fix goes in the report, not in the bin.
End with a table: fault, status, one-line description of the change.
```

`--crop x,y,w,h` renders only a window of the shot, at a width you choose, so a small area becomes a big picture. In the film's `source/` folder the numbers are pixels of our reference still. In your own project they are pixels of the frame your camera solve was made from.

Our whole review, from the first tile to the last fix, took about 56 minutes, with four agents looking and then four agents fixing.

## Step 5: rebuild and look again

A fix in one place can move something in another. So rebuild, and look at the start, the middle and the end of the move. Faults like to hide at the two ends, because you have been looking at the middle.

```bash
./assemble.sh cinematic_city.blend
./preview.sh example_block out/after_start.png --shot 1.0
./preview.sh example_block out/after_mid.png --shot 4.0
./preview.sh example_block out/after_end.png --shot 6.6
```

Replace `example_block` with your own modules, separated by commas, and the `--shot` times with your own. They are seconds into the reference clip.

If something new is wrong, go round again with only that tile. A small second round is cheap.

## Step 6: the motion draft

A scene can be perfect on every single frame and still look wrong when it moves. Things pop in. A window flickers. Feet slide. You will not see any of this in a still.

So render the whole move, small and rough:

```bash
./motion_test.sh cinematic_city.blend
```

That is 240 frames at 1280 pixels and 12 samples. Ours took about 8 seconds a frame, roughly half an hour in all. [The script](../shared/source/motion_test.sh) is three lines long and works in chunks of 24 frames. Between two chunks the render lock is free, so a fixer who wants a preview gets a turn. It skips frames that exist, so you can stop it and start it again.

The draft has no grade yet. Add it, then make a movie:

```bash
python3 pipeline/comp.py out/mt_b out/mt_c --frames 1-240 --sun render/sun
ffmpeg -v error -y -framerate 24 -i out/mt_c/comp_%04d.png -c:v libx264 -crf 18 -pix_fmt yuv420p out/motion_draft.mp4
```

### What to look for when you watch

Watch it at full speed first, then in short pieces. Write down the time of everything odd.

- Things that appear or vanish.
- Anything that jumps in brightness from one frame to the next.
- Windows or signs that twinkle.
- Feet that slide, or cars that drift sideways.
- A roof that slides against the buildings behind it. This is the sign of a wrong height ([chapter 2](02-matchmove.md#the-25-metre-roof)).
- Fans that seem to spin backwards ([chapter 7](07-life.md#part-4-fans-that-never-strobe)).

### Measure it too

Eyes miss small steps, so measure them:

```bash
python3 verify.py 240 out/mt_c
```

For every frame it takes the average brightness, and how much the picture changed since the frame before. A smooth shot has a smooth curve. A spike is a pop.

This is what a healthy draft looks like, from 24 frames of [the mountain in chapter 13](13-make-your-own.md#a-mountain-to-start-from):

```text
frames 24 bad []
brightness range 157.93 158.11 largest single step 0.038
frame change min/median/max 0.29 0.3 0.31 odd-one-out frames []
```

The clever part is the last list, `odd-one-out frames`. It names every frame that changed more than 1.6 times the usual amount. In a slow camera move nothing should be that far from typical, so a frame on this list is a pop, a flash or a hiccup. Chapter 12 has the numbers of the finished film.

### The shimmer test

Shimmer is the quiet enemy, and our way of rendering invites it. We use few samples and let a denoiser clean up. The denoiser sees one frame at a time. Where it has to guess, such as thin shadows or reflections in glass, it may guess a little differently on every frame. Each still looks perfect. In motion the wall crawls. Average brightness does not notice. Your eyes do, as a sort of itch.

The test follows a small calm patch, such as a wall, a roof or a window grid, from one frame to the next:

1. Slide and stretch the patch of frame n until it lies on top of the same patch in frame n+1. That takes out the camera.
2. Subtract the two. What is left is change that the camera cannot explain.

```bash
python3 check.py shimmer render/final 2000,1600 5920,440 7280,1600
```

Each pair of numbers is the top left corner of a patch 220 pixels wide. Choose places where nothing walks or drives. The script takes every 12th frame and its neighbour, and prints the usual and the worst change, in steps out of 255.

This is the finished film:

```text
patch 2000,1600: usually 1.86, worst 1.99 at comp_0229.png
patch 5920,440: usually 1.30, worst 1.40 at comp_0193.png
patch 7280,1600: usually 3.30, worst 23.55 at comp_0049.png   <- look here
```

**How to read it.** We tested ten patches. The usual change was between 1.3 and 4.0, and part of that is the film grain, which changes on purpose. Three patches said `look here`, so we looked. In two of them a spinning fan had drifted into the square. In the third it was a water tank with a row of pigeons. Nothing in them crawled. The number tells you where to look, and your eyes decide.

**Is it the denoiser?** Render ONE frame twice, with different noise, clean both and compare. The camera does not move and the film grain is the same, so what is left is mostly guessing:

```bash
for s in 7 1007; do
  ./pass.sh cinematic_city.blend beauty --w 7680 --spp 32 --min 16 --frames 121-121 --seed $s --out out/seed$s
  python3 pipeline/comp.py out/seed$s out/clean$s --frames 121 --sun render/sun --nosteam
done
mkdir -p out/two; cp out/clean7/comp_0121.png out/two/comp_0001.png; cp out/clean1007/comp_0121.png out/two/comp_0002.png
python3 check.py shimmer out/two 2000,1600 5920,440 7280,1600
```

This number must fall when you add samples. On the starter street it went from 4.2 at 1 sample to 3.1 at 4, 1.8 at 32 and 1.2 at 128. If it is nearly as large as the number from your film, the change you see is the denoiser. Give it more samples, or a second pass with a new seed. Do not blur it.

(We used to compare cleaned frames with noisy ones here and were proud that all ten patches passed. A reviewer pointed out that a hopeless render passes that test best. See [chapter 14](14-mistakes.md).)

## If you are short on time

Do not shorten this step. A fault found now costs one fix and a rebuild. The same fault found after the final render costs a final render. Our own rule: time never removes detail. If you are late, let the render finish later.

## Checklist

- [ ] One true frame rendered at the final width, graded, from the middle of the move
- [ ] The frame cut into tiles, and the reference cut the same way
- [ ] Every entry from the reviewers has a tile, a pixel box, a world position, a cause in code, a severity and a fix
- [ ] Fixers confirmed each fault before fixing it, and said honestly what they could not fix
- [ ] Rebuilt, and looked at start, middle and end again
- [ ] 240 frame draft rendered, watched, and measured with `verify.py`
- [ ] Shimmer measured on calm patches
- [ ] No fault of severity 3 or more left

Next: [Chapter 11, The final render](11-final-render.md)
