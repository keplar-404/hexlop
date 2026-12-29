# Chapter 7: Life

**By the end of this chapter you will have six cars and sixty people moving through your own film. You will also know how the film's 150 vehicles, 1,311 people, birds, fans and screens work, and how we checked that none of them is broken.**

*Work in `~/my-shot`. The few commands that show the film's own traffic and crowd start with `cd "$REPO/source"`. Lost on a word? [Glossary](glossary.md). New terminal window? [Paste this first](00-start-here.md#every-new-terminal-window).*

A city made of perfect buildings and nothing else looks like a model railway. The eye wants things to move, and it is quick to notice when they move wrongly. A taxi that slides through the car in front, a pedestrian who skates, a fan that seems to spin backwards: each one says "fake" at once.

![The street at actual pixels: taxis, vans, a cyclist, and a crowd where everybody casts a shadow](../media/crop_plaza.jpg)

Three habits kept all of it honest:

1. **Work it out in plain Python first, then hand Blender the answer.** Cars and people are numbers in a table. Blender never simulates them. It only plays the table back. That is fast, and the same seed gives the same city every time.
2. **Check by code, not by eye.** You can watch a clip ten times and miss two cars that overlap for three frames. A short function cannot.
3. **Respect the shutter.** Motion blur is on in the final render, and a few tricks break if you forget it. The rules are in one place at the end.

## Part 1: Traffic

### Your turn: six cars in five minutes

The finished car models are one file. Copy it into your project:

```bash
cd ~/my-shot
cp "$REPO/source/assets/vehicles.py" assets/
```

Now create `assets/my_cars.py`:

```python
"""Six cars on a street. Two lanes drive away from the camera, two come toward it."""
from lib.core import *
from assets import vehicles as V
from assets.kit_roof import _fcurves

YELLOW, WHITE, RED = (.80, .40, .012), (.70, .70, .68), (.42, .02, .015)
FPS, LAST = 24, 241
CARS = [   # kind, colour, lane x, y at frame 0, metres a second (minus = toward the camera)
    ('taxi',   YELLOW,  2,  80,   9),
    ('van',    WHITE,   2, 130,   9),
    ('suv',    RED,     6, 100,  11),
    ('bus',    WHITE,  -2, 290,  -8),
    ('taxi',   YELLOW, -6, 175, -10),
    ('school', YELLOW, -6, 330, -10),
]

def build():
    c = collection('traffic')
    for i, (kind, colour, x, y, speed) in enumerate(CARS):
        car = V.rig(kind, c, f'car{i}', colour, variant=i)['root']
        car.rotation_euler = (0, 0, math.radians(90 if speed > 0 else -90))
        for frame in (0, LAST):
            car.location = (x, y + speed*frame/FPS, 0)
            car.keyframe_insert('location', frame=frame)
        for curve in _fcurves(car.animation_data.action):
            for key in curve.keyframe_points:
                key.interpolation = 'LINEAR'          # constant speed, no easing
```

Look at two moments:

```bash
./preview.sh example_block,my_cars out/cars_1.png --frame 1 --w 1400
./preview.sh example_block,my_cars out/cars_120.png --frame 120 --w 1400
```

The cars have moved. Add `"my_cars"` to the `modules` list in `shot.json` and they are in your film. Keep the collection name `traffic`: the haze in chapter 9 ignores the shadows of everything in `traffic` and `people`, so that driving cars do not make the fog flicker.

**Now break it.** Change the first taxi's speed from 9 to 20 and render frame 120 again. The taxi is inside the van. Nothing in this code knows that there is another car. That is the problem the next section solves.

![The same street three times at frame 120: the taxi out of the way at 9 m/s, the taxi stuck inside the van at 20 m/s, and the taxi with a driver, waiting behind the van](../media/ch07_cars.jpg)

### The idea: cars are polite people in a queue

Imagine you are driving behind someone. You do three things without thinking:

1. You want to go at your own speed.
2. You do not want to hit the car in front.
3. You leave more room when you go faster, and much more when you are catching up.

The **Intelligent Driver Model** (IDM) is those three wishes in one line of arithmetic. Every frame, every car asks "how much room do I have, and how much would I like?", and speeds up or brakes:

```
room I want  =  a small gap  +  speed x 1 second  +  extra if I am catching up
push         =  1  -  (my speed / speed I want)^4  -  (room I want / room I have)^2
```

`push` is the pedal. 1 is full throttle, 0 is holding speed, less than 0 is the brake. The square matters: halve the room and the brake is four times as strong. So braking is gentle from afar and firm up close.

Nobody has to script a traffic jam. One taxi slows, the next slows a moment later, and a wave runs back down the lane, as on a real road.

### Your turn: give them a driver

Put this function above `build()` in `assets/my_cars.py`:

```python
def drive():
    """y of every car at every frame. Each driver watches the car in front in the same lane."""
    ACCEL, BRAKE, GAP, SECONDS = 1.8, 2.3, 2.0, 1.0   # m/s2, m/s2, metres when stopped, time gap
    size = [V.KINDS[kind][1].L for kind, *_ in CARS]
    way = [1 if car[4] > 0 else -1 for car in CARS]
    y, v = [car[3] for car in CARS], [abs(car[4]) for car in CARS]
    rows, closest = [list(y)], 999
    for _ in range(LAST):
        new_v = []
        for i, (_, _, x, _, speed) in enumerate(CARS):
            push = 1 - (v[i]/abs(speed))**4
            ahead = [(way[i]*(y[j] - y[i]), j) for j in range(len(CARS))
                     if CARS[j][2] == x and way[i]*(y[j] - y[i]) > 0]
            if ahead:
                distance, j = min(ahead)
                room = max(distance - (size[i] + size[j])/2, .1)      # bumper to bumper
                catching_up = v[i]*(v[i] - v[j])/(2*math.sqrt(ACCEL*BRAKE))
                want = GAP + max(0, v[i]*SECONDS + catching_up)
                push -= (want/room)**2
                closest = min(closest, room)
            new_v.append(max(0, v[i] + ACCEL*push/FPS))
        v = new_v
        y = [y[i] + way[i]*v[i]/FPS for i in range(len(CARS))]
        rows.append(list(y))
    print(f'[my_cars] closest gap {closest:.1f} m, last speeds', [round(q, 1) for q in v])
    return np.array(rows)
```

Then change `build()` so that it uses the answer. Add one line at the top and change two in the middle:

```python
    c = collection('traffic')
    path = drive()                                    # new
```

```python
        for frame in range(LAST + 1):                 # was: for frame in (0, LAST)
            car.location = (x, path[frame, i], 0)     # was: y + speed*frame/FPS
```

Leave the taxi's wish at 20 m/s and render frame 120 again. The output now has a line of its own:

```
[my_cars] closest gap 12.0 m, last speeds [9.4, 9.0, 11.0, 8.0, 10.0, 10.0]
```

The taxi would love to do 20. It does 9.4, behind the van, and never comes closer than 12 metres. That line is also habit 2: the code tells you that nobody touches, so you do not have to watch for it.

**Things to try.** Give the van a speed of .1, so that it blocks the lane. The taxi brakes and stops two metres behind it. Put ten cars in one lane with slightly different speeds, and a queue forms behind the slowest.

### What the film adds

Ours is the same idea with more politeness around it (`$REPO/source/assets/traffic.py`). There are 128 moving vehicles and 22 parked ones.

<a id="step-1-the-road-is-a-set-of-paths"></a>**Roads are curves, and you measure which way they run.** A car does not steer. It follows a path, stored as a point every 25 cm. Lanes bend gently, and turns have rounded corners. Each car looks 46 metres ahead along its own path and asks which body comes first, parked cars and cyclists included. We followed cars between three stills of the reference and learned that the avenue is two-way. Guessing would have put half the vehicles on the wrong side of the road.

**Every driver is a little different.** The time gap lies between .85 and 1.25 seconds, and buses and trucks accelerate more slowly. The numbers come from a seed, so car 17 is the same driver in every rebuild.

**Start with traffic already moving.** The simulation begins 36 frames before the film does. Otherwise every car in the city pulls away at the same instant, like the start of a race.

**Arrive on time.** We knew from the reference where each car should be at frame 120. Until then each car quietly adjusts its cruising speed to get there. Not hitting anything still comes first.

**Stop lines** are treated like a standing car. A car that is too close to stop in time is allowed to clear the junction, as a sensible driver would. An honest limit: the cars behave as if there are signals, but the traffic lights themselves do not change.

**A car is not a point.** The code puts two points on the path, one for each axle, and draws the body between them. So the body swings through a corner and does not turn on the spot. Both axles follow the same curve, like a tram. Real rear wheels cut slightly inside, which you cannot see from 190 metres.

**Weight.** The nose dips when a car brakes, and the body leans in a corner, through a small damped spring. Brake lights switch on at one level of braking and off at a lower one. With a single level they would flicker.

### Prove that nobody overlaps

Every pair of vehicles is tested at every frame with a simple idea: two rectangles do not touch if you can find a direction in which there is daylight between them. The film's build prints the result:

```bash
cd "$REPO/source"
./preview.sh traffic out/traffic.png --shot 4
```

Look for `[traffic] 128 moving + 22 standing, overlaps: 0`. If the number is not zero, the output names the two cars and the frames. The usual cause is a new car placed on top of another at frame 120.

<details><summary>The test, if you want it (shared/assets/traffic.py), laid out for reading</summary>

```python
def _overlaps(cars, X, margin=.10, step=1, f0=0):
    """separating-axis test for every pair at every frame"""
    ...
    for k in range(PRE + f0, X.shape[1], step):
        R = np.vstack([X[:, k], Q])                          # every body: x, y, heading
        d = R[J, :2] - R[I, :2]                              # from one centre to the other
        near = np.hypot(*d.T) < L[I] + L[J] + 1              # skip pairs that are far apart
        i, j, d = I[near], J[near], d[near]
        sep = np.full(len(i), -9.)
        for a, b, sg in ((i, j, 1), (j, i, -1)):             # look along each of the two bodies
            c, s = np.cos(R[a, 2]), np.sin(R[a, 2])
            r = R[b, 2] - R[a, 2]
            cr, sr = np.abs(np.cos(r)), np.abs(np.sin(r))
            dx = np.abs(d[:, 0]*c + d[:, 1]*s)
            dy = np.abs(-d[:, 0]*s + d[:, 1]*c)
            sep = np.maximum(sep, np.maximum(dx - L[a] - L[b]*cr - W[b]*sr,
                                             dy - W[a] - L[b]*sr - W[b]*cr))
        ...                                                  # sep < margin is an overlap
```

`L` and `W` are half lengths and half widths. `sep` is the widest strip of daylight found. If it is negative, there is none.

</details>

## Part 2: People

### Your turn: sixty people on the pavement

The film has 16 modelled characters, and they can walk for you too:

```bash
cd ~/my-shot
cp "$REPO/source/assets/people.py" assets/
```

Create `assets/my_people.py`:

```python
"""Sixty people on the left pavement. They walk straight on, and their feet do not slide."""
from lib.core import *
from assets import people as P

N, FPS = 60, 24
LOOKS = 6                                                   # the first 6 of the 16 characters

def build():
    c = collection('people')
    r = rng('my people')
    who = r.integers(0, LOOKS, N)                           # which character
    way = r.choice([-1, 1], N)                              # up or down the avenue
    speed = r.uniform(1.1, 1.6, N)                          # metres a second
    walked = speed[:, None]*np.arange(P.FR)/FPS             # metres walked: one row a person

    pos = np.zeros((N, P.FR, 3))
    pos[..., 0] = r.uniform(-15, -11.5, N)[:, None]
    pos[..., 1] = r.uniform(80, 180, N)[:, None] + way[:, None]*walked
    pos[..., 2] = .15                                       # the pavement is 15 cm high
    rot = np.zeros((N, P.FR, 3))
    rot[..., 2] = np.where(way > 0, 0, 180)[:, None]

    height = np.array([P.CAST[k]['H'] for k in who])
    stride = P.STRIDE*height/1.75                           # metres in one cycle of two steps
    cycle = walked/stride[:, None] + r.random(N)[:, None]   # distance picks the pose, not the clock
    pose = who[:, None]*P.NW + np.floor(cycle*P.NW).astype(int) % P.NW

    meshes = [P.person(k, 'walk', i) for k in range(LOOKS) for i in range(P.NW)]
    P.table_cloud('my_people', meshes, pos, rot, pose, c, None, P.wardrobe(who))
```

Stand on the corner and look at them:

```bash
./preview.sh example_block,my_people out/people.png --frame 100 --look -3,92,9,-13.5,106,1 --lens 40 --w 1200
```

![People walking on the pavement of the starter street, each in different clothes, half of them in the shade and half in the sun](../media/ch07_people.jpg)

Render frame 106 as well and compare: everybody has taken a step. Add `"my_people"` to `modules` in `shot.json`.

If you look long enough you will find two people walking through each other. They have legs, but no manners yet.

### Sixteen people, a lot of copies

We did not model 1,311 people. We modelled 16, at 3,900 to 5,800 triangles each: an office worker with a briefcase, a long overcoat with an umbrella, a hoodie with a backpack, someone reading a phone, a child with a school bag, a dog walker, a parent with a stroller and so on.

![All 16 characters standing in rows, each shown in several moments of a step](../media/ch07_sixteen_people.jpg)

Each character is a small set of statues: 20 frozen moments of walking, 6 of standing, and for some 2 of sitting. That makes 428 statues. To make a person walk, we show the statues one after another, like a flip book.

Clothes, hair and skin are not part of the statue. Each copy gets its own colours from a wardrobe table. Dark coats are common and orange ones are rare, as on a real street.

### Why the feet do not slide

This is the part worth stealing. **The pose is chosen by how far the person has walked, not by the clock.**

A person covers about 1.42 metres in one full cycle of two steps. So:

```
which of the 20 poses  =  metres walked / 1.42 * 20
```

If somebody slows down, their legs slow down by exactly as much, with no extra work. In the film a planted foot wanders by about 2 cm, with small jumps of up to 5 or 7 cm, because there are only 20 poses in a cycle and each one covers 7 cm. From 196 metres that is a pixel or two. **For a camera down in the street, use more poses:** in your copy of `shared/assets/people.py`, change `NW, NI, FR = 20, 3, 242` to `60, 3, 242`. Each pose then covers 2.4 cm, and the crowd needs about twice the triangles. In your `my_people.py` the line is `cycle = walked/stride + ...`.

### How the film's crowd knows where to go

Your sixty walk in straight lines. The film's people have a street to cope with (`$REPO/source/assets/people.py`):

- **A map of where you may walk.** The street is a grid of 25 cm squares. Pavements and crosswalks are on. Walls, planters and benches are off. The furniture is read from the street module itself, so if somebody moves a bench, people walk around it in its new place.
- **Arrows toward each goal.** For every goal, each square stores which way is downhill, as if the goal were a drain and the crowd were water. People follow the arrows, around every corner, with no route planning.
- **Manners.** Everybody looks a moment ahead and asks: will we touch, and how soon? If yes, step aside, harder the sooner it is. Two people who meet head-on both move to their right. Couples hold their place beside each other.
- **A quality gate.** Afterwards, everybody who got stuck, brushed through somebody else or would be run over is removed. The crowd asks the traffic where each car is on each frame. Every person in the film is a survivor.
- **No spinning.** Nobody turns faster than 5 degrees a frame. People who stand shift their weight now and then. Anybody who is held up stands still, and does not freeze in mid-step.

The 1,311 are 1,148 on the main street and plaza, plus 163 on the pedestrian street to the left, added later on a separate grid so that nobody in the first crowd moved.

### One object, not 1,311

A thousand animated objects would bring Blender to its knees. So a crowd is a single object: a cloud of points, with the right statue standing on each point. A table says where each person is on every frame and which statue to show. `table_cloud()` does that, for the film and for your sixty.

Two details matter for motion blur. Positions are blended between frames, so a moving person blurs cleanly. The statue is never blended: one shutter opening shows one pose. Otherwise you would see four faint legs.

### Check it

```bash
cd "$REPO/source"
PEOPLE_SHEET=1 ./preview.sh people out/sheet.png --look 5.3,-21,11,5.3,-5.5,.6 --lens 45 --w 1400
PEOPLE_SHEET=3 ./preview.sh people out/birds.png --look 5.6,-9,9,5.6,.6,.8 --lens 40 --w 1400
PEOPLE_BLUR=1 ./preview.sh people out/blur.png --look -12,-70,14,-19,-50,1 --lens 40 --w 1400
```

In order: the 16 characters in four moments of a step, the birds, and a close look at the crowd with motion blur on. (`PEOPLE_SHEET=2` shows the people who stand and sit.) Look for broken limbs. The last one prints `1311 people, 782 walking`, which is how we know how many there are. Nobody counted.

**Honest limits.** People have no faces. Walkers sometimes pause for a frame. Cyclists do not pedal. From 196 metres up you cannot tell, which is the only reason we got away with it.

## Part 3: Birds and paper

There are 30 gulls and 38 pigeons. Each flock follows a smooth curve, and each bird drifts a little around its own place in the flock and leans into the turns. An early version put the pigeons in neat rows. A flock without disorder looks like a formation display.

Wings are nine statues: eight of a wing beat and one glide. One rule makes them believable: **a bird may only start or stop gliding when its wings are level.** Without it, birds freeze with one wing in the air.

Eighteen bits of paper blow down the street in long low hops. They tumble only while they are in the air. A hop is the upper half of a wave, so the paper always comes back down to the ground and up again.

## Part 4: Fans that never strobe

![The tower roof at actual pixels: cooling fans caught mid-turn, with a little motion blur on the blades](../media/crop_tower_roof.jpg)

Film shows 24 pictures a second. Take a fan with 9 blades, so 40 degrees from one blade to the next. If it turns exactly 40 degrees between two frames, every picture looks the same, and the fan seems to stand still. A little slower, and it seems to creep backwards. It is the wagon wheel from old westerns.

The cure is a speed limit. The film never lets a blade move more than 36 percent of the way to the next blade in one frame (the function is `_spin` in `shared/assets/kit_roof.py`):

```
degrees a frame       =  rpm x .25
most that is allowed  =  .36 x 360 / number of blades
```

For 9 blades that is 14.4 degrees, or 57.6 rpm. The big fans ask for 62 to 84 rpm, so most of them run at the limit. From up here, nobody has complained.

Each fan also gets its own starting angle, its own direction, and a speed up to 10 percent lower, so no two are in step. The animation is two keyframes with a straight line between them. Every fan from `K.put` does this for you.

## Part 5: Signs that run themselves

The big screen types "GET INSPIRED." and wipes it again. There are no keyframes and no scripts in the file, only a **driver**: a number in a material that Blender works out from the frame number, with a short formula.

The trick is a second picture, the mask. It is the same size as the sign, and in it each letter is painted with its own number: 1 for G, 2 for E, and so on. The shader compares that number with a counter, and hides every letter above it. Count up and the message types itself. Count down and it erases.

| Frames | What happens |
|---|---|
| up to 40 | all 12 characters show |
| 40 to 69 | erased, one every 2 frames |
| 69 to 135 | typed, one every 5.5 frames |
| from 165 | erased again |
| from 194 | typed again. The film ends with eight characters showing |

<details><summary>The driver, if you want it (lib/mats/signs.py)</summary>

```python
BB1_N = ("max(0,min(12,12-floor((frame-40)/2))) if frame<69 else "
         "(max(0,min(12,floor((frame-69)/5.5))) if frame<165 else "
         "(max(0,12-floor((frame-165)/2)) if frame<194 else max(0,min(12,floor((frame-194)/5.5)))))")
```

It gives the counter, from 0 to 12. The other screens use `frame` more simply: tickers add `frame * speed` to the position of the picture, so it scrolls.

</details>

Every screen is drawn as a wall of LED panels, with dark seams, small differences in brightness and a fine grain of pixels. We also had dead pixels. At full size they looked like dirt on the picture, so on the big boards we repaired them.

![Triple Cheese billboard, steam and fans at actual pixels](../media/crop_signs.jpg)

## Part 6: Motion blur rules

The shutter is open for half of each frame, like a film camera with a 180 degree shutter. For anything that moves:

1. **Positions must be right between frames too.** Use real curves or blended tables, never "snap to the nearest frame".
2. **Never swap a mesh while the shutter is open.** Hold it for the whole frame.
3. **Keep a turning thing well below half a blade per frame.**
4. **One movement per object.** Car, wheels and body sway sit on separate objects, so each part blurs in its own way.
5. **Look at one blurred frame** before you spend a night on 240 of them.

## Checklist

- [ ] Six cars drive down your street, and `drive()` prints a closest gap that is not close to zero
- [ ] Sixty people walk on your pavement, and their feet stay where they step
- [ ] `my_cars` and `my_people` are in the `modules` list of `shot.json`
- [ ] You can explain in one sentence why feet do not slide: distance picks the pose
- [ ] You can explain why a fan has a speed limit
- [ ] You ran the film's traffic and saw `overlaps: 0`

Next: [Chapter 8, Steam](08-steam.md)
