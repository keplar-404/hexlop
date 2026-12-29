# Chapter 14: Every mistake

**By the end of this chapter you will know every wrong turn we took, what it looked like and how to avoid it, so you can make brand new mistakes instead.**

*Lost on a word? [Glossary](glossary.md).*

![An early steam test with thin plumes and bare roofs, against the final](../media/steam_before_after.jpg)

Left, one of our early tests. Right, the film. The film looks smooth. The record that made it does not.

Five mistakes taught us the most. Everything else is in tables below, sorted by stage. They are an index to the whole guide: find what you see in the first column, and follow the number on the right for the long version. A few rows, such as the fans, the closed lid and the crawling wall, are traps we saw in time.

## Five that are worth a story

### Two with a chapter of their own

**The roof that was 25 metres too high.** We guessed a height, drew a map at that height, and the map looked perfect. Any height gives a tidy map. ([The story](02-matchmove.md#the-25-metre-roof).) **The lesson:** one frame cannot tell you a height. Check every important object at the start, the middle and the end of the move.

**The textures that stayed behind.** We moved the scene file, it lost its pictures, and the overnight render started anyway, with a spotless log. ([The story](11-final-render.md#2301).) **The lesson:** pack the textures into the file, and always open the first finished frame at full size.

### The speed test with four equal results

We wanted to know whether fewer light bounces would save time. A script tried four variants. All four took exactly the same time and gave exactly the same picture. The tempting conclusion was "these settings make no difference".

The real reason was the shell. The script kept its options in a variable. In bash, an unquoted variable with several words in it becomes several words. In zsh, the Mac's own shell, it stays one long word. Blender's script got one odd word it did not recognise, ignored it, and ran the same settings four times.

We passed the options directly and ran it again. Fewer bounces really did save nothing we could measure. Same answer, but this time we knew it.

**The lesson:** if two results are exactly equal, your setting did not arrive. Change something that must show, and check that it does.

### The lock that let go

One Blender at a time is the rule that let 13 artists share one laptop. Every script takes a lock first ([chapter 4](04-the-brief.md#the-render-lock)). It worked in every one of them.

The guide also has commands that you paste into the terminal yourself. There the lock was taken and given back before Blender had even started. The scripts run in bash, where "let go at the end" means the end of the job. Your Mac's terminal runs zsh, where the same line meant the end of one small function. One line in `env.sh` fixed it.

We found it on the last check of this guide, by asking a question we had not asked before: is the lock there **while** the job runs?

**The lesson:** test a safety device while it is supposed to be working, not only after.

### The test that could not fail

To prove that our denoiser did not make the walls crawl, we compared cleaned frames with noisy ones. Cleaned ones must change less, we said, and all ten patches passed. A reviewer tried it on a hopeless picture with one sample per pixel. It passed too, with the best score of all. Of course it did: the noisier the render, the easier the test.

**The lesson:** before you trust a check, feed it something broken and watch it complain. [Chapter 10](10-review.md#the-shimmer-test) now has a test that can fail.

## Measuring the camera and the light

| What you see | Why | What to do | More |
|---|---|---|---|
| A file you can see will not open by name | Mac screenshot names hide a special narrow space before AM or PM | Use a wildcard: `ls ~/Desktop/Screen*` | [1](01-study-the-reference.md) |
| The reference is black in the shade | The final grade crushed it | Look for an ungraded or clay version, and line it up with your solved frame | [1](01-study-the-reference.md#step-6-look-for-the-ungraded-and-the-clay-versions) |
| The camera solve sticks at a 2.3 pixel error | Every frame was free to be anywhere, so many wrong answers fit | Tell the solver the move is smooth. Ours dropped to .35 pixels | [2](02-matchmove.md#what-we-did-on-the-real-shot) |
| The camera height is 45 m wrong (150.9 instead of 196) | Levelled from road points, and the moving cars bent the road | Level from three vertical building edges | [2](02-matchmove.md#why-not-just-use-the-road) |
| A tool calls your value an unknown option | The value starts with a minus sign | Join it with `=`, as in `--area=-58,46,100,300` | [2](02-matchmove.md#step-5-unroll-the-picture-into-a-map-rectifypy) |
| Shadow lengths do not fit the solved frame | The pixels were read in a picture 2.4 times bigger | `--pxscale 2.4`. Always write down which picture a pixel came from | [3](03-light-from-shadows.md#the-script-that-does-it-sunpy) |
| Shade only 2.6 times darker than sun, when the reference has about 7 | Too much sky, too little sun | Calibrate on grey boxes before anyone judges a material | [3](03-light-from-shadows.md#the-most-important-number-how-much-darker-is-shade) |
| Shade too bright, although the ratio "matches" the reference | A reference has been through a film look, and a `--linear` render has not | Compare a normal preview with the reference, never a linear one | [3](03-light-from-shadows.md#measure-it) |
| Shadows look blue and cold | The sky is at full colour, and no camera has taken some of the blue back | Lower the sky's saturation. Ours is .52 | [3](03-light-from-shadows.md#why-the-saturation-is-052) |

## Building

| What you see | Why | What to do | More |
|---|---|---|---|
| A shadow in the reference that nothing in the picture could cast | A building outside the frame casts it | Trace back toward the sun and put a plain slab there | [3](03-light-from-shadows.md#shadows-from-buildings-you-cannot-see) |
| Artists waiting for each other's materials | Names were not agreed | Fix the list of names first. Unknown names give a grey stub, so nobody waits | [4](04-the-brief.md) |
| Cars driving the wrong way | You assumed the direction | Track a few cars in the reference. Our avenue turned out to be two-way | [7](07-life.md#part-1-traffic) |
| Fans that seem to spin backwards | They turn too far between two frames | Cap the turn per frame by blade spacing, not by rpm | [7](07-life.md#part-4-fans-that-never-strobe) |
| Ribs that hide the glass, a tower 29 m too far forward, brick like varnished plywood, an empty street, a floating strut, dead LED pixels, pigeons in rows, grain in blocks | Nobody had looked at actual pixels yet | Tiles, reviewers, fixers. They found 50 faults in one frame | [10](10-review.md#what-the-faults-looked-like) |

## Steam, haze and grade

| What you see | Why | What to do | More |
|---|---|---|---|
| Steam squashed sideways | The wind (3.2) pushed it into the wall of the simulation box | Wind of about .6, more lift | [8](08-steam.md#the-four-versions) |
| Steam like cotton | The coarse `density` grid was loaded | Use `density_noise`, and erode the thin parts | [8](08-steam.md#the-four-versions) |
| Short, young plumes at frame 1 | The simulation started with the shot | Simulate longer and start 110 or more frames in | [8](08-steam.md#the-four-versions) |
| The plume sits beside its vent | The file's origin is the corner of the box, not the vent | Offset it by the corner | [8](08-steam.md#two-traps-in-the-placement-code) |
| Black steam in the shade | Light may scatter only twice inside the steam, and the cut-out buildings bounce none back | 12 bounces. We used a small glow instead | [8](08-steam.md#the-black-steam-bug) |
| Haze that is slow and noisy in Cycles | A world full of fog needs a huge number of samples | Add the haze after the render | [9](09-haze-and-grade.md#the-big-idea-light-the-air-afterwards) |
| Dark speckles in the haze over glass and leaves | The mist pass speckles on see-through surfaces | Clamp it to the range of the depth pass | [9](09-haze-and-grade.md#step-5-a-clean-distance-layer) |
| Fog burned out to white | The sun was ahead, and raising `g` multiplied the glow by up to 28 | Lower the haze's `sun` colour by the same amount | [9](09-haze-and-grade.md#looking-toward-the-sun) |
| Fog as even as a filter | The clumps are too small to read as banks | `cell` in `look.json` sets their size | [9](09-haze-and-grade.md#step-7-lookjson-every-dial) |
| Puddles like black holes | Mirror-smooth pools in matte ground reflect one dark thing | Rougher pools (.07), damp ground around them (.19), soft shorelines | [harbour](../examples/harbour/README.md) |

The last three come from the [harbour](../examples/harbour/README.md), the second shot made with this skill. A few dark crane reflections are still in it.

## The final render

| What you see | Why | What to do | More |
|---|---|---|---|
| The very first render takes two minutes | A Mac compiles its graphics programs once | Run it again. Only time the second run | [11](11-final-render.md#how-to-time-a-frame-properly) |
| A timing run "finishes" in a second | The frame already existed, so it was skipped | A new output folder for every test | [11](11-final-render.md#how-to-time-a-frame-properly) |
| The same frame takes twice as long | Something else uses the processor or the memory: a simulation, a browser | Stop it, then measure again | [11](11-final-render.md#look-after-the-laptop) |
| Cleaning the noise out of one frame takes 154 seconds and 8.5 GB | The denoiser ran on the CPU, on the whole 8K frame at once | Run it on the GPU in strips: 33 seconds, 3.6 GB | [9](09-haze-and-grade.md#step-2-denoise-with-help) |
| A wall that crawls when the film plays, though every still is fine | Few samples: the denoiser guesses a little differently on every frame | More samples, or a second pass. The shimmer test finds it | [10](10-review.md#the-shimmer-test) |
| The render has not moved for hours | The lid is closed. A closed lid sleeps a Mac, whatever `caffeinate` says | Lid open, plugged in | [11](11-final-render.md#look-after-the-laptop) |

## Delivering and sharing

| What you see | Why | What to do | More |
|---|---|---|---|
| A film that is shorter than it should be | One frame was missing, and ffmpeg quietly stops at a gap | `encode.sh` now looks for gaps first and names the frame | [12](12-deliver-and-share.md#part-b-encode) |
| A video whose colour tag is not the one you typed | The PNG frames carry their own tag, and ffmpeg believed them | Read the finished file with `ffprobe`. Never assume | [12](12-deliver-and-share.md#the-colour-tag-we-did-not-ask-for) |
| Steam files of 4.7 GB | A simulation stores far more than a viewer needs | One grid, nothing below .014, 16-bit, only the frames used: 1.0 GB | [12](12-deliver-and-share.md#d2-slim-the-steam) |
| Your user name inside the scene file | A `.blend` remembers folders, even in unused bytes | Rewrite the paths, write over the old bytes, then unpack the file and search it | [12](12-deliver-and-share.md#d3-hide-your-own-paths) |
| A search for your name that always finds nothing | The saved file is compressed, so `grep` sees only noise | Unpack it first, then search. Test a check on something it must find | [12](12-deliver-and-share.md#d3-hide-your-own-paths) |
| It opens for you and not for them | Your machine has your folders | Unzip it somewhere new and render a frame, like a stranger | [12](12-deliver-and-share.md#d6-test-it-like-a-stranger) |
| "Your file is broken, it does not look like the film" | Haze and grade are added after Blender | Say so in the readme | [12](12-deliver-and-share.md#d5-put-a-readme-inside-and-beside-it) |

## What is still less than perfect

This is the honest list, and it belongs in a chapter about mistakes.

- Far windows on the brick terraces are simple.
- Walkers sometimes pause for a frame.
- Cyclists do not pedal.
- Traffic signals do not change.
- Steam does not cast shadows, and is slightly separate from the scene's light.
- People have no faces.
- Windows throw no patches of sunlight onto the street or the buildings opposite.
- The tower roof behind the mast was partly invented.
- Only Blender 5.3.1 on macOS was tested.

## Checklist

- [ ] You have read the table for the stage you are about to start
- [ ] Two equal results make you suspicious
- [ ] You open the first finished frame at full size
- [ ] You check the delivered file, not just the frames
- [ ] You keep a list of what is less than perfect, and publish it

That is the end of the road, and the start of yours. Pick a place you love, open [chapter 13](13-make-your-own.md), and make its first grey box tonight.

Next: back to the front page, or look up a word in the [glossary](glossary.md).
