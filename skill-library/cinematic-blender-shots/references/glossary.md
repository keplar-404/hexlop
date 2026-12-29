# Glossary

Every term this guide leans on, in plain words. Use your browser's search (Cmd + F, or Ctrl + F) to find one. The chapter in brackets is where you meet it properly.

## Pictures and film

| Word | What it means |
|---|---|
| **Frame** | One still picture of a film. Ours has 240 of them, 24 for every second. |
| **Plate** | The real footage or picture you are trying to match. |
| **Render** | Letting the computer work out the finished picture from the 3D scene. Also the picture you get. |
| **Pass** | A separate render of one part, such as only the steam. The parts are put together at the end. |
| **Grade** | The final colour treatment: contrast, warmth, darker corners. ([9](09-haze-and-grade.md)) |
| **Ungraded** | The same picture before that treatment. Not pretty, but you can see into the dark parts. ([1](01-study-the-reference.md)) |
| **Clay render** | Everything in one plain grey, so you judge the shapes and not the paint. |
| **Grey box** | A plain block standing where a building will be. Cheap to make, cheap to move. ([2](02-matchmove.md)) |
| **Contact sheet** | Many small frames of a clip on one page. |
| **Crop** | Cutting away the edges of a picture. |
| **Motion blur** | The smear of things that move while the camera's shutter is open. ([7](07-life.md)) |
| **Grain** | The fine speckle of film, added on purpose at the very end. |
| **Compositing** | Laying separate renders over each other. Nuke is a program for it. |
| **Gamma** | A dial that lifts the dark parts of a picture. |
| **Overscan** | Rendering a margin around the frame that is cut off later. ([2](02-matchmove.md#real-lenses-bend-straight-lines)) |
| **Vignette** | Corners that are a little darker than the middle. |
| **Glow, bloom** | Very bright spots bleeding a little into their surroundings. |
| **View transform** | The rule that squeezes real amounts of light into the range a screen can show. ([9](09-haze-and-grade.md)) |
| **Codec** | The way a video file is squeezed to a sensible size. H.264 plays everywhere, HEVC keeps more quality. ([12](12-deliver-and-share.md)) |

## Camera and measuring

| Word | What it means |
|---|---|
| **Matchmove** | Working out from a video where the real camera was, so that a 3D camera can do the same move. ([2](02-matchmove.md)) |
| **Feature** | A small spot you can recognise again, such as the corner of a window. |
| **Track** | One feature, followed through many frames. |
| **Solve** | The step where a program finds the one camera that explains all the tracks. Also its result. |
| **Solve error** | How many pixels a solved point misses the spot where you really saw it. Under 0.8 is good here. |
| **Bundle adjustment** | The method inside the solve: nudge the camera and all the points together until they fit the picture. |
| **Parallax** | Near things slide past faster than far things when you move. |
| **Triangulate** | Finding where something is from two lines of sight that cross. |
| **Focal length** | How zoomed in the lens is, in millimetres. A small number sees wide, a big one sees far. |
| **Pitch** | How far the camera looks up or down. |
| **Plan view** | The frame redrawn as if you looked straight down, like a map. |
| **Median** | The middle value of a list. One crazy number cannot pull it away. |

## Building things

| Word | What it means |
|---|---|
| **Geometry** | Real 3D shape, as opposed to a picture painted on it. |
| **Module** | One Python file that builds one part of the scene. ([5](05-modelling-detail.md)) |
| **Mesh** | A shape made of triangles. |
| **Triangle** | The smallest piece of a 3D surface. More triangles, more detail, more memory. |
| **Normal** | The direction a surface faces. |
| **Bevel** | A rounded or sloped edge. It catches a thin line of light, and the eye reads that as "real". |
| **Instance** | A copy that costs almost no memory, because it points at the original. |
| **Seed** | A starting number for "random" choices. Same seed, same result, every time. |
| **Deterministic** | Run it twice and get exactly the same thing. |
| **Stub** | A grey stand-in that keeps things working until the real part exists. |
| **Z-fighting** | The flicker you get when two surfaces sit in exactly the same place. |
| **Kitbash** | Building from ready-made parts. We did not. |
| **Parapet** | The low wall around the edge of a roof. |
| **Coping** | The row of flat stones on top of a wall, which keeps the rain out. |
| **Cornice** | The ledge that sticks out near the top of a building. |
| **Lintel** | The beam or stone over a window or a door. |

## Surfaces, light and air

| Word | What it means |
|---|---|
| **Emissive** | A surface that gives off light by itself, like a lit window or a neon tube. |
| **Bounce** | One hop of light from one surface to the next. |
| **Texture, map** | A picture wrapped around a shape. It can hold colour, roughness or bumps. ([6](06-materials.md)) |
| **Material, shader** | The recipe that says how a surface answers to light. |
| **Node** | One small step in that recipe. Blender draws them as boxes joined by lines. |
| **UV** | Addresses on a surface that say which part of the texture goes where. |
| **Albedo** | A surface's colour with no light on it. |
| **Roughness** | 0 is a mirror, 1 is chalk. |
| **Elevation** | How high the sun stands above the horizon, in degrees. ([3](03-light-from-shadows.md)) |
| **Stop** | One stop is twice the light, two stops are four times. Photographers count like this. |
| **Shadow map, sun map** | A picture of the scene seen from the sun. What the sun cannot see is in shade. ([9](09-haze-and-grade.md)) |
| **Simulation** | The computer works out, frame by frame, how smoke moves. ([8](08-steam.md)) |
| **Domain** | The invisible box that the smoke lives in. |
| **Bake** | Working something slow out once and keeping the result in files. |
| **Voxel** | A small cube of air or smoke, the 3D cousin of a pixel. |
| **VDB** | The file format for smoke and clouds: a pile of numbered voxels. |
| **Froxel** | A voxel that gets bigger with distance, so that it always fills about the same part of the picture. |
| **Holdout** | An object that cuts a hole in a pass, so that steam disappears correctly behind a roof. |

## Computer words

| Word | What it means |
|---|---|
| **Terminal** | A window where you type commands instead of clicking. ([0](00-start-here.md)) |
| **JSON** | A plain text file of settings: names in quotes, a colon, a value, commas between them. |
| **Script** | A file full of commands that run one after the other. |
| **Cycles** | The part of Blender that makes realistic pictures by following light. |
| **Ray** | A straight line of light, or of sight, that the computer follows through the scene. |
| **Sample** | One light path tried for a pixel. Few samples look grainy, many take longer. ([11](11-final-render.md)) |
| **Noise** | Two meanings. In a render: grain from too few samples. In a texture or in fog: useful randomness, made on purpose. |
| **Denoiser** | A program that cleans the grain out of a picture with few samples. |
| **Metal** | Apple's way of letting programs use the graphics chip. |
| **EXR** | A picture file that keeps the true amount of light, far brighter than white if needed. |
| **Lock** | A sign on the door that says "one Blender is already in here". ([4](04-the-brief.md)) |
| **Agent** | One Claude working on its own task. |
| **Brief** | The one document every agent reads before it starts. ([4](04-the-brief.md)) |
| **Ultracode** | A word in your message that lets Claude Code run many agents on one job. |

Back to [Chapter 0, Start here](00-start-here.md), or the front page.
