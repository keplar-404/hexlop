> This is the production brief as the modelling agents received it, corrections included. Only one private folder path and the name in a watermark were taken out. The `refs/` and `matchmove/*.png` images it mentions are frames of someone else's film, so they are not in this repository. [Chapter 2](02-matchmove.md) shows how to make your own, and [chapter 4](04-the-brief.md) explains why the brief looks like this.

# CINEMATIC CITY - production brief (read fully before writing code)

We are recreating a film-quality aerial shot of Midtown Manhattan in Blender 5.3 Cycles, fully procedurally from Python
(no downloads, no external assets, no network). 10 s, 24 fps, 240 frames, camera pushes forward and tilts down. Target output
is ABOVE 4K (up to ~7680 px wide). The client's words: "marvel level detail", "every pixel to have utmost detail".

## Look at the references FIRST (Read tool on the PNGs in refs/)
- `refs/ungraded.png`  the real shot at t_ref 4.0, ungraded: THE modelling reference. `refs/clay_full.png` same view, clay.
- `refs/c_*.png` enlarged colour crops, `refs/k_*.png` the same crops in clay: `right_roofs tower_roof tower_face mid_block avenue right_low plaza far_right`
- `refs/graded_start.png graded_mid.png graded_end.png`  final look at start / middle / end of the move (what enters and leaves frame)
- `matchmove/g0.png` top-down rectified plan of the GROUND, 8 px per metre, cyan grid 10 m, red lines every 50 m. px->metres: x = -60 + px/8, y = 130 - py/8
- `matchmove/r95.png` plan at z=95.5 (x=10+px/11, y=-20-py/11), `r112.png` at z=112 (x=20+px/11, y=-30-py/11), `r85.png` at z=85 (x=15+px/11, y=20-py/11),
  `r126.png` at z=126 (x=-110+px/9, y=20-py/9), `r9.png` at z=9 (x=-60+px/11, y=80-py/11), `r66.png` at z=66 (x=5+px/11, y=90-py/11). Only things AT that height are in true plan position.
- exact pixel->metres for any pixel of ungraded.png if you know its height:
  `cd matchmove && python3 -c "from px import w,hz; print(w(1690,720,113)); print(hz(1212,485,y=8.6))"`  (w: pixel+height -> xyz; hz: pixel + known x= or y= -> xyz)
The camera solve is accurate to ~0.35 px and has been verified by overlay. Trust it.

## World: 1 unit = 1 metre. +Y runs up the avenue away from camera, +X right, +Z up, street level z=0
Camera travels from (-1.7,-216,196) to (-1.9,-167,196), 31.9 mm lens, looking +Y and down 40 deg -> 49 deg.
(Light levels were recalibrated at 19:05: sun 6.6, sky 0.17, so shade is about 1/7 of sunlight, as in the reference.)
Sun: elevation 27 deg, shadows fall toward (+0.54, -0.84) in XY. So faces toward -X and +Y are sunlit; faces toward +X and -Y (toward camera) are in shade.
Visible ground: roughly x -60..40, y -90..+175. Nothing beyond y=230 is ever seen. No sky is ever seen.
Pixel size in the final: about 1.5 cm at 100 m, 3 cm at 200 m. So model real geometry down to ~2-3 cm on near roofs (70-130 m away), ~5 cm on street level.

| id | what | x | y | z (top) |
|---|---|---|---|---|
| TOWER | left modernist slab, concrete fins + dark glass | -100..-50 | -131.3..-20 | 126.5 parapet; roof floor ~120.5; louvre band 116.5..126.5; fins every 6.15 m along the +X face and along the -Y face |
| R1 | right foreground art-deco brick block, terraced to the street | 22..48 roof (parapet line x=22.5..23.8) and continuing south past camera to y=-175 | -97..-175 | roof 95.5; step terraces on the street side: z 84.5 at x 20.5..22.5, z 75 at x 18..20.5, further steps down to the street wall at x=15..18 |
| P1 | penthouse on R1 (stained white stucco, 2 wooden tanks) | 32.5..45 | -121.3..-107.3 | 113; its wider base step x 31.8..46, y to -123 at z 100; lower brick annexes south of it |
| BOX | raised steel/stucco box on a rusted lattice trestle | 28.2..32.8 | -118..-106.3 | 105 (box 4.5 m tall, trestle under it down to 95.5) |
| P2 | tall neighbour, pale side wall, tank + cooling unit on roof | 47.6..72 | -128.2..-106 | 113 |
| R2 | mid-right block: open steel pit, machinery roof, big street billboard on its west edge | 18..61.7 | -97..-50.8 | main roof 85, rear plant deck 88-94; its brick street face steps at x=15..20 |
| CANOPY | ribbed sidewalk shed / podium roof along R2/R1 street side | 13.4..18 | -60..-8 | 9 |
| MID | 2-3 storey retail block "coffee" | white part x -57..-48.5, tan part -48.5..-25.5, dark entrance -25..-18 | 3.5..66 | 9 |
| BB1 | curved LED billboard tower, south | -31..-18 | 18..30 (screen faces -Y, convex, bowed) | 10..38 |
| BB2 | second LED tower behind it | -34..-19 | 55..66 | 10..38+ (blue header sign above to 41) |
| TRIPLE | tan brick building with giant burger ad | 14.5..46.6 | 8.5..28.6 | 66.5; ad on -Y face z 13..40; its west face has a tall blue sign and vertical signs; another same-family building right behind it y 30..60, roof ~67 |
| DARK1/2 | two dark curtain-wall towers | 42..68 / 69..101 | front face y=-13 | 170+ (tops never seen) |
| STEP | stepped masonry tower far right | 85..130 | -30..-70 front | 80 (setbacks at ~80, 70, 60) |
| BACK | far block across the next cross street | -120..-35 | front face y=105 | 25..45 |
| KIOSK | subway/plaza entrance building | -42.2..-18 | south of -74.5 | 8 |
Street: avenue roadway x -12..10 (y>0), x -14.5..10.5 (y<-11). Cross street A roadway y -10.6..-0.6. Cross street B around y 72..98. Plaza x -50..-15, y -74..-11. Crosswalks: see g0.png.

## Shared code (read lib/core.py, it is short)
`from lib.core import *` gives: `MB` (numpy mesh builder: box cbox beam ibeam angle cyl ring tube prism quad grid stamp obj mesh ntris), matrices `T(x,y,z) R(deg,axis) S(s)` (compose with @),
`place(mesh_or_collection, matrix, coll)`, `instances(name, [meshes], mats[n,4,4], coll, which)` for hundreds..100k copies, `collection(name)`, `mat(name)`, `rng(seed)`.
Every asset module is `assets/<module>.py` exposing `build()` which creates everything in `collection('<module>')`. Deterministic (use rng(seed), never global random or time).
UVs are metric automatically; each part gets a random 'rnd' face attribute (0..1) that shaders use for variation, so build things out of separate parts (per brick pier, per window, per panel).
If animation is needed: 24 fps, frames 1..240, key from frame 0 to 241 (motion blur is on), linear interpolation where motion is constant.

## Material names (shaders written in parallel by the lookdev artist in lib/mats/base.py; an unknown name yields a grey stub, never a crash)
brick_tan brick_brown brick_red brick_grey limestone terracotta concrete_clean concrete_dirty concrete_fin stucco_white_dirty stucco_grey stucco_cream
roof_silver (patched, dirty silver/white coating) roof_tar roof_gravel roof_membrane_grey
metal_galv metal_galv_dirty metal_white metal_grey metal_dark metal_black metal_rust metal_rust_dark metal_alu metal_louvre_dark metal_green paint_yellow paint_red paint_blue
wood_tank wood_tank_roof wood_plank rubber_black plastic_white
glass_window (punched windows: dark reflective glass, per-window blind/interior variation from rnd) glass_curtain (dark curtain wall) glass_tower (TOWER glazing, blue-grey, varied reflections) glass_skylight interior_dark
asphalt asphalt_patch concrete_sidewalk pavers_brick paint_white_worn paint_yellow_worn curb_stone manhole soil
If your module needs its own special shaders (signs, car paint, cloth, leaves), register them in `lib/mats/<module>.py` with `from lib.materials import material` / `@material('name')`. Do NOT edit base.py, core.py, shot.py or another module's files. If core.py truly lacks something, add a helper in your own module.

## Roof kit (shared/assets/kit_roof.py, written in parallel)
`from assets import kit_roof as K; K.put(kind, coll, matrix, seed=0, **params)` places a finished prop, base centre at local origin, z up, fans already spinning. See its header for kinds/params.

## Preview (one Blender at a time on this fanless 16 GB Mac, the script queues you behind a lock)
`./preview.sh <module>[,<module2>] out/<module>_<n>.png --w 1000 --spp 24`                     whole shot at t_ref 4.0
`./preview.sh <module> out/x.png --crop 1344,300,720,560 --w 1400`   close-up of a window of the shot given in ungraded.png pixels (compare with the same region of the reference)
`./preview.sh <module> out/x.png --look ex,ey,ez,tx,ty,tz --lens 50`  free camera;  `--clay` for form;  `--shot 1.0|6.6` for start/end framing;  `--frame N`
`matchmove/overlay.sh out/fullshot.png out/ov.png` blends a full-shot render with the reference: use it to verify placement.
Render, Read the PNG, compare critically with the reference, improve. Expect 4-8 iterations. Keep previews <= 1400 px and <= 48 spp; never launch Blender any other way, never in the background, never two at once. Never kill processes you did not start.

## Budget
Unique (non-instanced) triangles: <= 2.0 M per module. Repeated things (windows, fins, AC units, bolts, people, cars) MUST be instanced. build() should run in < 40 s.

## Quality bar
- Real construction logic: things have thickness, supports, fixings, flashing, drains, cables, wear. Nothing floats, nothing interpenetrates visibly, no z-fighting (offset decals >= 5 mm), no bare boxes: break every large surface with panel seams, caps, joints, ledges, pipes, stains, junk.
- Bevel hard edges that catch light (bevel 0.01-0.04). Irregularity: slight random offsets/rotations, missing pieces, different ages.
- Match the reference's silhouette and placement within ~0.5 m, then go BEYOND it in fine detail.
- Invented brand names only for signs (the reference ones are fictional: GET INSPIRED, SUPERDRIP, TRIPLE CHEESE..). No real logos, no watermark.
- Faces must be wound outward (normals out); check with --clay for black patches.

## EXTRA REFERENCES from the artist's breakdown video (same city, other light/camera; added 19:05) - look at the ones showing your part
- `refs/yt_tower_cooling_towers.jpg`  TOWER roof: big louvred cooling towers in galvanised steel, each inside a bent-pipe frame, mesh-covered round fan shrouds, steel grid at parapet level with stub walkways, gold-lit perforated louvres between fins
- `refs/yt_r2_p1_tanks.jpg`  R2 pit with rust trusses, 2x3 fan bank, tanks, P1 with warm cracked stucco, bracketed parapet; R1 north end with a 4-fan long condenser unit
- `refs/yt_p1_p2_stucco.jpg`  P1 stucco colour/cracks/windows, P2 roof (snow-like worn silver coat, six-fan unit, big pipe loops), fire escapes, brick building far right with square windows
- `refs/yt_r1_terraces_ducts.jpg`  HERO: the street terraces seen from above (brick piers with stone caps, ribbed cap strips, deep slots), roof edge pipe bundle, galvanised ducts with elbows, annex roofs with stone coping, dentilled stepped parapet
- `refs/yt_r1_south_annexes.jpg`  P2 south face fire-escape stairs, annex roofs
- `refs/yt_far_avenue_bb2.jpg`  BB2 top, BACK brick building with setback tower and arched windows, black/green sign panels, traffic
- `refs/yt_plaza_avenue.jpg`, `refs/yt_wide_avenue_south.jpg`  plaza, crowd density and long shadows, vehicles from above, KIOSK building with its own small LED screen, dark signs, curved vents
- `refs/yt_wide_right.jpg`  DARK1/DARK2 facades (pale horizontal spandrels vs dark mullions), STEP, TRIPLE roofs, R2 from further back
The hero shot (refs/ungraded.png) stays authoritative for placement; use these for construction detail and surface character.

## CORRECTION (triangulated between two camera positions, OVERRIDES the table, the plan images and any coordinates in your task prompt for R2)
Plan images only give true XY for things at exactly that height. Wherever height was assumed, parallax between t_ref 4.0 and 6.5 is the truth. For any hero object whose height you are unsure of,
check your preview at BOTH `--shot 4.0` (vs refs/ungraded.png) and `--shot 6.6` (vs refs/graded_end.png) and `--shot 1.0` (vs refs/graded_start.png): it must land in the right place in all three.
R2 truth (constants live in ROOFS in shared/assets/r2.py; the roof artist must use those, not numbers from the prompt):
- main roof z 78.6: x 18.3..54, y -84..-61; south wall y=-84; 13 m light court between R2 and R1
- rust truss frame standing on it, top z 87: x 27..52, y -85..-74.5; steel tank on it, apex (36.6,-76.2,95.7)
- stucco plant room x 28.5..39, y -69.5..-63.4, top 89.3; twin-fan slab x 40.5..51, y -71..-61, top 89, fan hubs (41.1,-70.5) and (47.3,-70.5)
- six-fan bank hubs x 57.5..63.5, y -70..-66.5, z 77 (well floor ~74)
- rear low roof z ~60: x 23..76, y -60..-17; flat panels x 64..76, y -40..-28, top 61; cooling towers y -20..-45, decks z 64..70; three chimneys at its north edge
- billboard face x 19..22, y -84..-50, z 85..95; grey neighbour x 77..86, y -37.5..-17, z ~59

## REAL NEW YORK PHOTOS from the client (surface truth only; placement and framing still come from the hero reference)
- `refs/real_golden_street.jpg`, `refs/real_dusk_street.jpg`: asphalt is never uniform: rectangular tar patches, darker wheel tracks, pale worn centre, bike-lane stencils and chevrons, chipped crosswalk bars, round utility covers; low sun rakes along the road and gives it a warm sheen. Zig-zag fire escapes on brick fronts with their shadows, projecting bracketed cornices, stone lintels, weathered plank sidewalk-shed roofs, window AC units, rooftop graffiti on parapets and bulkheads, awnings, thin street lamps
- `refs/real_chinatown_street.jpg`: density of shop signs, awnings and parked cars along both curbs; neighbouring fronts all differ in colour and height
- `refs/real_midtown_aerial.jpg`: THE check for roofs from the air: pale silver/grey roofs broken by dark tar, bulkheads, tanks, setbacks; warm sunlit faces against deep blue-grey shade; every roof is different and cluttered
