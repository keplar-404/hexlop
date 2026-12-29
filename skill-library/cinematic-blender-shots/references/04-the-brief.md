# Chapter 4: The brief

**By the end of this chapter you will have one document that lets many AI artists build one scene at the same time, a simple trick that keeps them from crashing one laptop, and a prompt you can paste to start them.**

*Lost on a word? [Glossary](glossary.md). Working alone? Read "What goes into it", because a brief saves one person's time too. Then go on to [chapter 5](05-modelling-detail.md).*

One artist cannot build 7.5 million triangles in an evening. Thirteen can, but only if they never have to ask each other anything.

![The city being assembled piece by piece](../media/buildup.gif)

## The idea: one document, no questions

Imagine thirteen builders on one street, each building a different house. If everybody has to stop and ask "where does my house end?", the street never gets built. Give each of them the same plan, and they can all start at once.

The brief is that plan. It answers six questions before anybody asks them:

1. What are we making, and what does it look like?
2. Where does everything stand, in metres?
3. How small must the details be?
4. Which tools can I use, and what are they called?
5. How do I look at my work without disturbing the others?
6. When am I done?

If a question comes up that the brief does not answer, the brief was wrong. Fix the brief, not the artist.

## What goes into it

The real one is [in the appendix](appendix-the-brief.md), exactly as our artists got it. An empty one to fill in is already in your project, as `BRIEF.md`. Open both next to this table.

| Part | What ours says | Why it is there |
|---|---|---|
| The shot | What it is, how long, how big. "No downloads, no external assets, no network." The owner's own words: "marvel level detail" | A quote sets the bar better than an adjective of yours. And nobody loses ten minutes looking for a free brick texture |
| The pictures | One line for each: what to take from it. One of them is named as the judge for placement | Otherwise two artists copy two different pictures, and their buildings do not meet |
| "The camera has been verified. Trust it." | That sentence | Without it, a careful artist spends an hour doubting the camera |
| The world | Which way is x, y and z. The sun, and which faces are lit. **A table of every building in metres** ([chapter 2](02-matchmove.md) fills it) | Everybody reads the same row for the same wall |
| The size of a pixel | "About 1.5 cm at 100 m, 3 cm at 200 m. So model real geometry down to 2 or 3 cm on near roofs" | It says where to stop. Smaller than a pixel is wasted, bigger is missing |
| Shared tools | The functions in `lib/core.py`, and one rule: your module is one file with one `build()` in it, and you never edit anybody else's file | Thirteen people can write at once without treading on each other |
| Names, agreed in advance | All 49 materials and the call that places a roof prop, before any of them existed | Nobody waits. See below |
| Limits | 2 million unique triangles and 40 seconds of building time per module. Anything repeated must be an instance | One artist cannot eat the memory of the other twelve |
| The quality bar | Things have thickness, supports and wear. Nothing floats. Invented brand names only | "Done" means the same thing to everybody |
| Corrections | At the bottom, newest last | See below |

### Names are a promise

The artist who makes materials and the artists who use them started in the same minute. How does that work?

They agreed on the names first. Somebody writes `'brick_tan'` in their code while no such brick exists yet. Blender does not complain. Our tools hand back a plain grey stand-in, and print `[mat] STUB brick_tan`. Later the real brick is finished, and the same code turns into brick without a single edit.

That is the cheapest trick in this chapter and the most useful. Agree on the names, put a stand-in behind each, and nobody ever waits. (It also means that `STUB` in the output of a finished scene is a fault. Somebody spelled a name wrong.)

### Corrections are part of the brief

At 19:06 one agent proved that a roof stood [25 metres lower](02-matchmove.md#the-25-metre-roof) than the brief said. Other artists were already building on it. What now?

- **Add, never rewrite.** The correction goes to the bottom. People who started an hour ago can see what changed.
- **Say that it wins.** Ours begins: "OVERRIDES the table, the plan images and any coordinates in your task prompt". Otherwise people believe the table, because it comes first.
- **Put the true number in code.** The heights of that block live in one list in `shared/assets/r2.py`. The artist who builds its roofs reads them from there, so the two can never drift apart.

Light was corrected in the same way. We set it on grey boxes before judging any material ([chapter 3](03-light-from-shadows.md#the-most-important-number-how-much-darker-is-shade)). Do the same, and measure your own ratio. Do not copy ours.

## Who does what

Thirteen roles, one owner for every file:

| Started at once | Waited for something |
|---|---|
| Materials (49 of them) | Roof of the tower |
| Roof props (35 kinds: tanks, fans, ducts, railings) | Roofs of the brick block |
| The tower | All other roofs |
| The brick block and its penthouse | |
| The block with the rusty frame | |
| Billboards, signs and the corner building | |
| The far background | |
| Street, plaza and trees | |
| Vehicles and how they move | |
| People and birds | |

The three roof artists waited until the roof props existed. At most 8 worked at once. The whole crew needed about 2 hours and 4 minutes.

The main Claude did not sit and wait. While the others modelled, it built and tested the haze, the colour and the steam on grey boxes. When the city came together for the first time at 20:10, the first finished-looking frame followed five minutes later.

With the eight agents of the review in [chapter 10](10-review.md), that makes 21 agents, about 6.7 million tokens and 1,376 tool calls.

## The render lock

Thirteen artists, one laptop, 16 GB of memory. One Blender at a time is fine. Thirteen are not. So everybody takes a turn, like with the key to a single bathroom.

The trick is a folder. Making a folder either works or fails, with nothing in between. If two scripts try in the same instant, the computer promises that exactly one succeeds. So: whoever manages to create the folder may start Blender. Everybody else tries again two seconds later.

```bash
#!/bin/bash
until mkdir /tmp/demo.lock 2>/dev/null; do sleep 2; done      # the door: only one script can create this folder
echo $$ > /tmp/demo.lock/pid                                  # a name on the door
trap 'rm /tmp/demo.lock/pid; rmdir /tmp/demo.lock' EXIT       # open it again at the end, even after an error
echo "$1 is working"; sleep 3; echo "$1 is done"
```

Save it as `turn.sh` and run `bash turn.sh first & bash turn.sh second`. The second one waits politely.

The real one is the function `lock` in `source/env.sh`. It does a little more:

- **If the holder crashed,** its name is still on the door, but that process no longer exists. The next script notices, cleans up and goes in.
- **It can give up.** `preview.sh` stops waiting after some minutes and says `LOCK TIMEOUT: another render is still running`. Nothing is broken. Run the same line again. The other scripts wait as long as it takes, in silence.

Every script that starts Blender takes the lock first. There is one exception: the long steam bake in [chapter 8](08-steam.md), which you have to keep away from renders yourself.

With this, thirteen artists shared one fanless laptop for two hours, and no preview ever ran out of memory.

## Looking at your work (`preview.sh`)

Every artist lives in one loop: change, look, change. So looking must be quick. Most previews took less than 30 seconds.

```bash
./preview.sh example_block out/test.png --shot 5 --w 1000 --spp 24
```

First the module (or several, with commas), then the picture to write, then any of these:

| Option | What it does | If you leave it out |
|---|---|---|
| `--shot 5` | Looks through the real camera at second 5 | 4.0 |
| `--frame 120` | The same, but by frame number | |
| `--crop x,y,w,h` | Only this window of the shot, enlarged. The numbers are pixels of the picture you solved | The whole view |
| `--look ex,ey,ez,tx,ty,tz` | A free camera: where it stands, then what it looks at. Add `--lens 50` | The shot's camera |
| `--w`, `--spp` | Width, and samples for each pixel | 960, 32 |
| `--clay` | Everything in one pale grey, so you judge the shape and not the paint. A black patch means a face is inside out | |
| `--linear` | For measuring light ([chapter 3](03-light-from-shadows.md)), not for judging beauty | |

Read two lines of the output, every time:

```
BUILD 2.1s objects=1549 unique_tris=582,652
RENDER 3.8s -> /path/to/out/test.png
```

The first one is your budget: building time and triangles.

No preview shows the haze or the colour, because they are added after the render. For those, use `./look_test.sh` ([chapter 9](09-haze-and-grade.md)).

## Copy-paste prompt for one agent

Fill in `BRIEF.md` first. Then give each agent this, with your own words in the angle brackets:

```text
You are the <ROLE> artist for the shot described in BRIEF.md.

1. Read BRIEF.md completely, down to the corrections at the bottom. Do not start before you have.
2. Look at every reference image named in the brief that shows your part, using the Read tool.
3. You own ONLY these files: assets/<module>.py (and lib/mats/<module>.py if you need shaders).
   Do not edit any other file. If something is missing from core.py, add a helper in your own file.
4. Your zone, from the brief table: <rows of the table that are yours, with x, y, z>.
5. Build it as real parts: separate bricks, panes, planks. Instance anything repeated.
6. Check your work with:  ./preview.sh <module> out/<module>_<n>.png --shot 4.0 --w 1000 --spp 24
   and with --crop and --look for close-ups, and --clay for form.
   Give every ./preview.sh, ./pass.sh and ./look_test.sh call a Bash timeout of 600000 ms, because it
   may have to queue. LOCK TIMEOUT, or a call that was cut off, only means that somebody else was
   rendering: run the same line again. Change nothing, and never start Blender any other way.
   Never run it in the background. Never kill a process you did not start.
7. After EVERY preview, open the picture and compare it with the reference crop. Name the biggest
   difference and fix it. Expect 4 to 8 rounds.
8. Stay inside the budget: at most 2.0 M unique triangles, build() under 40 s, deterministic (rng(seed) only).
9. Finish with a report of at most 150 words: what is built, the BUILD line (time and triangles),
   and every defect you know about, honestly.
```

Three lines in there earn their place every time.

**The timeout.** Claude Code stops a command after two minutes unless the call asks for more, and after ten at the most. A preview that waits in the queue behind seven others can easily need that long. Without the line, it is cut off for no visible reason, and a helpful agent starts to "repair" things that were never broken. Only the main agent may run longer jobs: in the background, with a log in a file.

**Open the picture after every preview.** An agent that only reads "render finished" builds blind.

**Every defect you know about, honestly.** A report that says "all good" teaches the reviewers nothing.

### Running many at once

Ask Claude Code to start one sub-agent for each role, with the prompt above. Keep at most 8 running. Artists who depend on others wait for their reports. The main agent collects every report before it puts the scene together. (The [skill](00-start-here.md#step-7-install-the-skill) does all of this by itself.)

### Running one, or none

Thirteen is not a magic number. Use one agent, or yourself, and do one role after the other: the biggest building, then the street, then the roofs, then life. Materials and roof props come with the project. The brief, the loop and the limits are the same. You only wait longer.

## Checklist

- [ ] `BRIEF.md` names every picture and one judge, and has a table of everything in metres
- [ ] It says how big a pixel is, and where to stop
- [ ] Names of materials and props are fixed before anybody writes code
- [ ] Every file has exactly one owner
- [ ] Every Blender run goes through the scripts, and so through the lock
- [ ] Agents know the timeout, and what `LOCK TIMEOUT` means
- [ ] Corrections go to the bottom and say that they win

Next: [Chapter 5, Modelling detail](05-modelling-detail.md)
