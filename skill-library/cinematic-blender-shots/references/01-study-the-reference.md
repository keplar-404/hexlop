# Chapter 1: Study the reference

**By the end of this chapter you will have a clean copy of your reference, a list of every object in it, one picture chosen as the judge, and a note of what you may take and what you may not.**

*Lost on a word? [Glossary](glossary.md). New terminal window? [Paste this first](00-start-here.md#every-new-terminal-window).*

![Six stages from grey boxes to the finished frame](../media/evolution.jpg)

Here is the whole project in six steps. The first one, grey boxes, already lines up with the last. That only works because we spent the first ten minutes looking, before we built a single thing.

## Why we look first

The usual mistake is to start modelling after a quick glance. Three hours later you find out that the roof is the wrong shape, that the sun comes from the other side, or that the traffic runs both ways. Looking is cheap. Rebuilding is not.

Our rule for this step: **you can name everything bigger than 30 pixels.** If you cannot name a blob, you do not yet know what to build there.

You need a video or a still of the shot you want to recreate. If you only have an idea, skip to [If you have no reference](#if-you-have-no-reference).

## Set up

Ours was a 16 second screen recording of somebody else's film. Yours can be anything, but practise on our clip first, because it comes with the answers. Work inside the project from [chapter 0](00-start-here.md), in the folder `refs/`:

```bash
cd ~/my-shot/refs
C="$REPO/media/practice_clip.mp4"
ls "$C"
```

`C` is now short for the clip. (If the last line says `No such file`, set `REPO` again as in chapter 0, Step 4.)

One Mac trap: the name of a screen recording contains a special narrow space before AM or PM. It looks like a space and is not one. If a file you can see "does not exist", let the computer fill in the name: `ls ~/Desktop/Screen*Recording*`.

## Step 1: ask the file what it is

```bash
ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,duration,nb_frames -of default=nw=1 "$C"
```

```
width=1600
height=670
r_frame_rate=24/1
duration=10.000000
nb_frames=240
```

Size, frames per second, length, number of frames. Write down the same five for your own clip. The gap between the size you have and the size you want tells you how much detail you will have to invent.

Then play it once at normal speed and say out loud what you see. Is the camera steady? Does the picture cut to another place? Is there text on the screen?

## Step 2: cut the baggage off

A screen recording holds things that are not the film: black bars, a progress bar, perhaps a logo. They never move. Chapter 2 finds the camera by watching how things move, so a logo that sits still would tell it that the camera does too.

![Left: a recording with black bars, a progress bar and a logo. Right: only the film](../media/crop_before_after.jpg)

Our clip is clean, so let us make it dirty. This adds bars, a progress bar and a white box that plays the logo:

```bash
ffmpeg -v error -y -t 3 -i "$C" -vf "pad=1600:900:0:115,drawbox=40:850:1520:8:gray:fill,drawbox=40:850:500:8:red:fill,drawbox=1480:700:80:60:white:8" messy.mp4
```

Now ask ffmpeg where the picture ends:

```bash
ffmpeg -v info -ss 1 -t 2 -i messy.mp4 -vf cropdetect=limit=24:round=2:reset=0 -f null - 2>&1 | grep -o "crop=[0-9:]*" | tail -1
```

It says `crop=1600:744:0:114`, which reads as width, height, and the top left corner. But the film is 670 high, not 744. The tool only knows black, and a progress bar is not black. So use its answer as a start, open a frame, and correct it by eye:

```bash
ffmpeg -v error -y -ss 1 -i messy.mp4 -vf "crop=1360:670:120:115" -frames:v 1 cropped.png
```

Open `cropped.png`. No bars, no logo.

Why 1360 wide? The logo sits in the last 120 pixels on the right, so we cut 120 there, **and the same 120 on the left**. The tools of chapter 2 assume that the lens points at the middle of the picture. We tried it the lazy way and cut 130 pixels from one side only. The camera moved up by 9 metres, and every check still said "good".

Keep the four numbers. From now on every tool takes them as `--crop`.

## Step 3: the contact sheet

Every second of the clip on one page. One look, and you know the story of the shot.

```bash
ffmpeg -v error -y -i "$C" -vf "fps=1,scale=480:-1,tile=5x2" -frames:v 1 sheet.jpg
```

Read the middle part like a recipe: take one frame a second, make each 480 pixels wide, lay them out five across and two down. A longer clip needs more tiles, such as `tile=4x4`.

![The contact sheet of the practice clip: ten frames, one per second](../media/contact_sheet.jpg)

Yours should look like this. Find three things that changed between the first picture and the last.

<details>
<summary>Ours</summary>

- The big screen types its message, wipes it, and starts again. The screen above it changes its advert.
- A flock of birds crosses in front of the dark tower and leaves.
- The dark tower on the left gets narrower, and the wooden water tanks on the right slide down. Nobody moved them. That is the camera flying forward.

</details>

Then answer two questions about your own clip.

**What does the camera do?** Say it in one sentence. Ours: "it pushes forward and tilts down, and never swings sideways." Chapter 2 asks for exactly this.

**Does it ever cut to another place?** Then keep one shot, and one shot only.

## Step 4: three frames at full size

The contact sheet is for the story. Details need pixels.

```bash
ffmpeg -v error -y -ss 0   -i "$C" -frames:v 1 start.png
ffmpeg -v error -y -ss 5   -i "$C" -frames:v 1 middle.png
ffmpeg -v error -y -ss 9.9 -i "$C" -frames:v 1 end.png
```

The number after `-ss` is the second. We take 9.9 and not 10, because there is no frame at the very last instant.

Open them one at a time, zoom to 100 percent, and go over the whole picture slowly. Why three? Because a move hides and reveals. The start shows the roofs close to the camera, the end shows the street. And something can look right in one frame and be wrong in the others. That happened to us with a whole roof, and [chapter 2](02-matchmove.md#the-25-metre-roof) tells the story.

## Step 5: read what the author wrote

If your reference is online, step through it there. On YouTube, pause and use the `,` and `.` keys to go one frame back or forward.

Then read the description. Always. Ours said how the film was made: Blender, ready-made detail parts, a 4K render at 500 samples, about 4 minutes a frame on an RTX 4060 Ti, put together in Nuke. In one minute we knew the target quality and the tools. It is the cheapest lesson you will ever get.

## Step 6: look for the ungraded and the clay versions

This was the best find of the whole study.

A finished film has been through a **grade**, the final colour treatment. It is lovely to watch and terrible to study, because it pushes the dark parts into black. You cannot build what you cannot see.

Many artists show how they made their film in a "breakdown". Ours did, and it held two gifts:

1. **An ungraded frame.** The same shot before the colour treatment, with everything in the shadows still visible. It became our judge for where things stand and what colour they are.
2. **A clay render.** The same shot with every surface in one plain grey. It shows what is really built and what is only paint.

Look for yours: behind-the-scenes clips, the artist's portfolio, the end of the video. Pause on each card and take a screenshot. The close-ups of roofs and cooling towers that we found there are tiny in the film itself.

No ungraded version anywhere? Lift the dark parts of the one you have:

```bash
ffmpeg -v error -y -ss 5 -i "$C" -vf "eq=gamma=2.0" -frames:v 1 lifted.png
```

It is ugly and useful. Use it to see what is there. Never take a colour from it.

## Step 7: the two minute game

Set a timer for two minutes and write down everything you can name in this picture. Things count, and so does light.

![One corner of our film at full size: a crossing, a shop, a roof and a lot of people](../media/crop_street.jpg)

Done? Now open our list.

<details>
<summary>What is in there</summary>

- **On the road:** orange and yellow taxis, white vans (one with lettering on its side), silver cars, a red car, worn crosswalk stripes, stop lines, a double yellow line, painted arrows, dark patches of new asphalt.
- **Over the road:** traffic lights on long arms, street lamps.
- **On the pavement:** people with long shadows, food carts under red and white parasols, trees, newspaper boxes, a blue mailbox, a red booth, a bike rack, advertising screens.
- **On the shop:** a blue sign, display windows, a club entrance with a lit sign and a striped awning.
- **On the roof:** big air conditioning boxes, pipes, round vents, gravel, loose planks and crates, rows of skylights at the far left, the curved foot of a billboard.
- **In the plaza:** brick walls, benches, a dense hedge.
- **In the air:** seagulls. And haze: things get paler toward the top of the picture.
- **The light:** one slanted strip of sun across the road, between the shadows of two buildings.

</details>

If you found ten, you are good. If you found the strip of sun, you are ready for chapter 3.

Now do it for real, on your own reference. Write it into `refs/INVENTORY.md`, because everybody who helps you, human or Claude, will want to read it. Go over the picture several times: buildings first, then roofs, then street, then people and cars, then signs and light. Five passes find more than one long look.

For each thing, note three answers:

| What is it? | Near or far, big or small? | Does it move? |
|---|---|---|
| Steel water tank | Near, fills a tenth of the width | No |
| Cooling tower | Near. You can count the slats, so you must build the slats | The fans turn |
| Brick tower at the back | Far. The outline and the colour matter, nothing else | No |
| Taxis | Small, but many | Yes, both ways |

The second answer decides how much work a thing deserves. The third is a list of separate jobs for later.

**When something is unclear,** enlarge only that bit:

```bash
ffmpeg -v error -y -ss 5 -i "$C" -vf "crop=300:200:100:300,scale=1200:-1:flags=neighbor" -frames:v 1 magnified.png
```

That cuts out a piece 300 wide and 200 high, starting 100 from the left and 300 from the top, and makes it four times bigger. `neighbor` keeps every pixel as a hard square, so you see what is really there and not what a smoothing filter made up.

**Watch the traffic and the crowd.** Following single cars told us that the avenue runs both ways, which is easy to miss from above. And look at the shadows of people who stand still. In chapter 3 each of them becomes a sundial.

## Step 8: what to take from photos, and what not to copy

A reference gives you two different things. One is the **composition**: where things are and what the camera does. The other is **surface truth**: what a real tar patch looks like. Keep them apart.

The owner added five real photographs of New York. We used them for surface truth only: tar patches and wheel tracks, chipped crosswalk paint, low sun raking over a wall, zig-zag fire escapes, weathered scaffolding, and the fact that no two roofs are alike. We looked, learned how the world behaves, and wrote code that behaves that way. Not one photograph was pasted into the scene.

| Take | Do not take |
|---|---|
| Where things stand, the camera move, the time of day | Anyone's pixels, textures, models or footage |
| How wear, dirt and clutter work in the real world | A photograph as a texture |
| The method the author published | Their signs, logos or brand names |

Every model and surface in our film was made from nothing, and so was the artwork on every sign.

We did break the last row of that table. Several of our signs, such as GET INSPIRED, TRIPLE CHEESE and SUPERDRIP, repeat the wording of signs in the original film. The brands are fictional and we drew the pictures ourselves, but the words were not our idea, and we noticed only when we checked this guide. So we say it here and in the credits. Write your own signs from the start.

## Step 9: choose the judge

When two pictures disagree, which one wins? Decide now, one sentence per picture, and add it to `refs/INVENTORY.md`. Ours:

- **The ungraded frame** decides where things go, and their colour.
- **The graded film** decides the mood. Not how dark the shade is, because the grade has changed that.
- **The breakdown close-ups** decide roof and terrace details.
- **The photographs** decide wear and dirt, and nothing else.

Later, when two artists disagree about the colour of a wall, you point at one line instead of holding a meeting. These sentences open the production brief in [chapter 4](04-the-brief.md).

## Step 10: say where the idea came from

Write down now whose work this is: the title, the author and the link. You will need them on the day you share your film, and by then the browser tab is long closed. [Chapter 12](12-deliver-and-share.md#part-f-credit) says where the names go, and what not to publish.

## If you have no reference

Then the reference is in your head, and you have to get it out before you build.

1. Describe the shot in one sentence. "A slow push over a snowy village at dusk, smoke rising from the chimneys."
2. Say what the camera does and how wide the lens is.
3. Collect three to five real photographs of such a place, for surface truth.
4. Write the inventory as a plan: what must be in the picture, near, middle and far.

[Chapter 13](13-make-your-own.md) has worked recipes. You can skip chapter 2, because there is no real camera to find.

## Checklist

- [ ] You know the size, frame rate and length of your clip
- [ ] Bars, player controls and logos are cut off, evenly around the middle, and you kept the four crop numbers
- [ ] You can say in one sentence what the camera does, and there is no cut
- [ ] You looked at the start, the middle and the end at 100 percent
- [ ] You looked for an ungraded or clay version, and read the description
- [ ] `refs/INVENTORY.md` names everything bigger than 30 pixels, and says which picture decides what
- [ ] You wrote down whose work inspired yours

Next: [Chapter 2, Matchmove](02-matchmove.md)
