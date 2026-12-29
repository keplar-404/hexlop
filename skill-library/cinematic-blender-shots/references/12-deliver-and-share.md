# Chapter 12: Deliver and share

**By the end of this chapter you will have a checked video file that plays on ordinary devices and, if you want, a `.blend` that a stranger can unzip, open and render.**

*Work in the project folder: `~/my-shot`, or `source/` for the film itself. Lost on a word? [Glossary](glossary.md). New terminal window? [Paste this first](00-start-here.md#every-new-terminal-window).*

The last frame landed at 16:38 on 15 December. The film was encoded by 16:42, and a shareable zip was built and tested by 16:50. Twelve minutes, after 17 hours of waiting. They went smoothly because each step had a check in it. This chapter is the checks.

![A finished frame from the film](../media/final_frame.jpg)

## Part A: verify every frame

You have 240 graded PNG files. Before you encode them, prove that all 240 are good. Not "I looked at a few". All of them, by machine.

```bash
python3 verify.py 240 render/final
```

The first number is the frame count and the second is the folder. Both are optional: they default to 240 and `render/final`.

### What it checks

[`verify.py`](../shared/source/verify.py) opens every frame and looks for five things:

| It looks for | Which means |
|---|---|
| A file that will not open, or ends early | Something crashed in the middle of writing |
| A different size from frame 1 | A test frame got into the folder |
| Anything but 16 bits per channel | Saved at 8 bits by mistake. You would see bands in the sky |
| Magenta: strong red and blue, little green, in more than 0.01 percent of the sampled pixels | Missing textures. This test would have caught [our worst moment](11-final-render.md#2301) without anyone opening a picture |
| Blocks of pure black in more than 0.2 percent of the picture | A hole in the render |

Then it looks at the film as a whole: how bright each frame is, and how much each frame differs from the one before. [Chapter 10](10-review.md#measure-it-too) explains those two.

Last, it compares batches. The frames were rendered out of order, every 8th first and the gaps later. If one batch was made with a slightly different setting, its average brightness gives it away. In a healthy render the three numbers at the end are nearly the same.

### What good looks like

Our film had zero bad frames, and a largest brightness step of 0.09 on a scale of 255. You cannot see that.

Read your own output like this:

- `bad []` is the one that matters. Any entry is a frame to redo.
- `largest single step` should be small. A step of several units means something flashed, or one frame was graded differently.
- `odd-one-out frames` lists frames that changed much more than usual. A few are normal when something moves quickly. A long list is a problem.

To redo a bad frame, delete its `comp_NNNN.png`. If the render itself is bad too, also delete its `beauty_NNNN.exr` and `.ok`. Then run the same two commands as before (for us `./render_all.sh 7680 32 0` and `./follow.sh`). They skip everything that exists and make only what is missing.

## Part B: encode

Encoding turns 240 huge pictures into one small video file.

```bash
./encode.sh render/final cinematic_city
```

The first word is the folder with the graded frames. The second becomes the name of the files. The frame rate comes from `shot.json`, or is 24 if there is none. If a frame is missing in the middle, the script stops and names it. (ffmpeg by itself would end the film at the gap, without a word.) You get two files, in a `delivery` folder:

| File | What it is | Ours |
|---|---|---|
| `NAME_FULLRES_hevc10.mp4` | Full size, HEVC, 10-bit colour | 8K, 160 Mbit per second, 193 MB |
| `NAME_4K_h264.mp4` | 3840 pixels wide, H.264, 8-bit | 4K, 96 MB |

Why two? The 8K one is the real film, but few devices play 8K smoothly. The 4K one plays almost anywhere, including phones and web pages. Publish both.

The heart of [`encode.sh`](../shared/source/encode.sh) is two ffmpeg commands. This is the first, with the variables filled in and one option on each line:

```bash
ffmpeg -v error -y -framerate 24 -start_number 1 -i render/final/comp_%04d.png \
  -vf "scale=out_color_matrix=bt709,format=p010le" \
  -c:v hevc_videotoolbox -profile:v main10 -b:v 160M -tag:v hvc1 \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -movflags +faststart delivery/cinematic_city_FULLRES_hevc10.mp4
```

### The words

- **Codec**: the method used to squash video. H.264 is old and plays everywhere. HEVC (also called H.265) is newer, makes smaller files at the same quality, and is needed for sizes as big as 8K.
- **10-bit colour** (`main10`, `p010le`): each colour has 1,024 steps instead of 256. In a hazy sky, 8 bits show faint bands and 10 do not. That is why the 16-bit PNG frames were worth making.
- **Bit rate** (`-b:v 160M`): millions of bits per second. 160 for 10 seconds is about 200 MB, which matches the 193 MB we got.
- **`crf`**, used for the 4K file: you ask for a quality instead of a size. Lower is better. 14 is very high for H.264.
- **`hevc_videotoolbox`**: the Mac's built-in hardware encoder, much faster than software. If it is not there, the script uses `libx265` with `-crf 15`.
- **`-tag:v hvc1`**: a label Apple players need. Without it, QuickTime may refuse the file.
- **`+faststart`**: puts the index at the front, so a web page can start playing before it has everything.
- **`bt709`**: the colour standard for HD video. `out_color_matrix=bt709` does the colour maths, and the three `-color_...` flags write labels into the file, so a player does not have to guess.

### The colour tag we did not ask for

There are three of those labels: the primaries (which red, green and blue), the matrix (the maths) and the transfer (the brightness curve). The script asks for bt709 three times. Our finished film has it twice. The third label says `iec61966-2-1`, which is the catalogue number of sRGB.

Nobody typed that. The PNG frames carry an sRGB label of their own, and our ffmpeg (9.0.1) believed the pictures and ignored the `-color_trc` flag, without a word.

It is a lucky accident, because the pictures are right and the flag is wrong: our grade really does write sRGB. So leave it. If a platform insists on bt709 there too, add one more step to the end of the filter:

```text
-vf "scale=out_color_matrix=bt709,format=p010le,setparams=color_trc=bt709"
```

We tested all of this on six frames. The flag alone changed nothing. `setparams` changed the label, and only the label: the pictures inside were identical to the last bit.

### How to know it worked

The script ends by reading both files back. For our film:

```text
h264,3840,1608,yuv420p,10.000000,240
96M delivery/cinematic_city_4K_h264.mp4
hevc,7680,3216,yuv420p10le,10.000000,240
193M delivery/cinematic_city_FULLRES_hevc10.mp4
```

That is the codec, width, height, pixel format, length in seconds and number of frames, then the size.

## Part C: check the delivered file itself

Here is a rule that sounds silly until it saves you: **the file you give people is a different thing from the frames you checked.** It has been through a codec and a colour conversion. It is the one thing everybody will see, so check that thing.

Do these in order. Each takes under a minute.

1. **Read its labels.** `ffprobe` says what is really inside, not what you meant to put there:

   ```bash
   ffprobe -v error -of default=nw=1 -show_entries \
     stream=codec_name,width,height,pix_fmt,color_space,color_transfer,color_primaries,duration,nb_frames \
     delivery/cinematic_city_FULLRES_hevc10.mp4
   ```

   Ours answers `hevc`, 7680, 3216, `yuv420p10le`, `bt709`, `iec61966-2-1`, `bt709`, 10 seconds and 240 frames.

2. **Pull a frame out and look at it at 100 percent.** Take the middle, then the first and the last:

   ```bash
   ffmpeg -v error -y -ss 5 -i delivery/cinematic_city_FULLRES_hevc10.mp4 -frames:v 1 out/delivered_5s.png
   ```

   Second 5 is frame 121, so open it next to `comp_0121.png`. For the first frame use `-ss 0`, for the last `-ss 9.95`. This checks the detail and the colour maths. It cannot show you a wrong brightness label, because ffmpeg hands you the same pixels whatever the label says.

3. **Play it in a real player, next to the PNG.** Use QuickTime and a browser. This is where a wrong brightness label shows: the film looks washed out, or too dark, beside the picture. Watch to the end for stutters, a frozen first frame or a missing last one.

4. **Play the 4K file on another device,** such as your phone. This is the only check that shows what the average viewer gets.

5. **Look at the sizes.** If your 160 Mbit file is only a few MB, or the 4K file is much bigger than the 8K one, something is wrong.

## Part D: sharing the `.blend`

You can also give away the scene, so that someone can look through the camera, move a building and render their own frame. A `.blend` is very easy to share badly. This is how we made ours work for a stranger.

### D1. Pack the textures

The scene has to carry its own images, or they stay behind on your disk. Run `pack.py` on it ([chapter 11, C2](11-final-render.md#c2-pack-the-textures-and-make-the-file-refuse-to-lose-them)). A packed scene works from any folder.

### D2. Slim the steam

Blender stores smoke as VDB files, one for each frame. Ours were 4.7 GB. Four changes got them down to 1.0 GB:

1. **Keep one grid.** Each file holds several sets of numbers. The render reads only the fine density ([chapter 8](08-steam.md)), so the rest is dead weight.
2. **Zero everything below 0.014.** Smoke that thin cannot be seen, but it takes space until the numbers are exactly zero. A mostly empty grid is tiny.
3. **Save 16-bit numbers** instead of 32-bit. Half the space.
4. **Keep only the frames the shot uses.** The simulation ran for 430 frames, and the first 110 or so are only there to let the plume grow.

The slim files live in a folder called `steam` next to the `.blend`. The scene finds them by the path `//steam/`, where `//` means "next to this file". So whoever unzips it must keep the two side by side, and the readme says so.

This was a one-off, so there is no script for it here. If your shot has smoke, ask Claude Code:

```text
Write a Python script using the OpenVDB Python module or Blender's own bpy.
It reads every .vdb file in <folder>, keeps only the grid named <the fine
density grid>, sets every voxel value below 0.014 to zero, writes it back
as 16-bit float, and writes the results into <new folder>. Skip frames
outside <first>-<last>. Print the total size before and after.
```

### D3. Hide your own paths

A `.blend` file remembers the computer that made it, and that usually includes your name. We found ours in three places: the paths of the pictures (even packed ones), the last folder open in the file browser panel, and old bytes that stay in the file after you overwrite something. A font path can do it too.

Save this as `share.py` in the project folder. It cleans all of them and writes a compressed copy into a new folder:

```python
import bpy, os

for i in bpy.data.images:                             # 1. every packed picture forgets the folder it came from
    if i.packed_file:
        n = '//textures/' + os.path.basename(i.filepath.replace('\\', '/')); i.filepath_raw = 'x'*900; i.filepath_raw = n
        for p in i.packed_files: p.filepath = 'x'*900; p.filepath = n     #    write over the old path first, see below
for f in list(bpy.data.fonts): bpy.data.fonts.remove(f)
for sc in bpy.data.screens:                           # 2. the file browser forgets the last folder
    for a in sc.areas:
        for sp in a.spaces:
            if sp.type == 'FILE_BROWSER' and sp.params:
                sp.params.directory = b'x'*500        #    first write over the old path, then clear it
                sp.params.directory = b'/'
bpy.ops.outliner.orphans_purge(do_recursive=True)     # 3. throw away everything nobody uses

os.makedirs('Cinematic_City', exist_ok=True); bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('Cinematic_City/Cinematic_City.blend'), compress=True, relative_remap=False)
```

The lines that write a long row of `x` look silly, and they are there for a reason. Set a folder to `/` and Blender replaces one letter. The rest of the old path stays behind it, with your name in it. So we write over all of it first, for the file browser and for every picture.

Run the script on the packed scene:

```bash
( . ./env.sh; lock; "$BLENDER" -b cinematic_city.blend --python share.py )
```

Compression is worth it. Ours went from 855 MB to 403.

**How to know it worked:** unpack the new file and search it for your login name. Blender brings the unpacker along:

```bash
( . ./env.sh; "$BLENDER" -b --factory-startup --python-expr "
import io, zstandard
raw = open('Cinematic_City/Cinematic_City.blend', 'rb')
f = io.BufferedReader(zstandard.ZstdDecompressor().stream_reader(raw, read_across_frames=True))
print('FOUND', sum(line.count(b'yourname') for line in f))" )
```

You want `FOUND 0`. Search for the bare name and not for the whole path, because a piece of a path can survive on its own. Ours read `sers/yourname`.

Then search once more, for the name of your project folder. Ours was still there after the login name was gone, behind a few of the texture paths, and we found it on the very last check before publishing.

Do not use plain `grep` for this. A compressed file hides its text the way a zip does, so `grep` finds nothing whatever is inside. The first draft of this page recommended it. Then we hid a name in a test file: `grep` counted 0, and the lines above counted 1. A check that cannot fail is not a check.

### D4. Set it up so F12 does something sensible

Someone will press F12 within seconds. Make that give them a picture, not a six-hour job. We set the shared file to 4K and 64 samples, kept the ray settings of the real render, and left the timeline on a middle frame.

### D5. Put a readme inside and beside it

Put a `README.txt` in the zip, and paste the same text into a text block inside the `.blend`, so it survives if the two get separated. Say how to open it, what hardware it needs, why a straight render looks different from the film, and who to credit. The start of ours, to copy:

```text
HOW TO OPEN
 1. Unzip the whole folder. Keep "Cinematic_City.blend" and the "steam" folder side by side.
 2. Open Cinematic_City.blend in Blender 5.3 or newer. Press Numpad 0 to look through the camera.
 3. Edit > Preferences > System: choose your graphics card under Cycles Render Devices.
 4. F12 renders one frame. Ctrl+F12 renders the whole animation.
 All textures are inside the .blend. No add-ons and no scripts are needed.

WHAT YOU NEED (estimates; the film was rendered on a 16 GB MacBook Air M5)
 1080p or 4K: 8 GB graphics memory, 16 GB system memory
 8K (7680 x 3216): 12 GB or more graphics memory, 32 GB system memory
 If memory is tight, hide the "people" or "steam" collection, or lower the resolution.
```

Do not leave out the sentence that says **a straight render looks cleaner and less hazy than the film**, because the haze, the light shafts and the grade are added outside Blender. Without it, the first thing someone will write is that your file is broken.

### D6. Test it like a stranger

Everything above can be correct on your machine and still fail on theirs, because your machine has your folders, your add-ons and your settings. So pretend to be someone else:

1. Make the zip.

   ```bash
   zip -r Cinematic_City.zip Cinematic_City
   ```

   Ours was 1.2 GB.

2. Move the zip somewhere unrelated, such as a new empty folder on a different drive or a different user account. Unzip it there.

3. Start Blender and open the unzipped `.blend`. Press Numpad 0. Check that the textures show (no magenta) and the steam is there.

4. Render one frame with F12. Check it looks the way the README promised.

5. Check the file for your name once more, as in D3.

## Part E: where to put a big file

A normal Git repository is the wrong place for a 1.2 GB file. GitHub refuses single files above 100 MB there, and everyone who clones it would wait for it, forever. (These limits are GitHub's. Check their current pages.)

**GitHub Releases** are the right place. A release is a named version of your repository, with its own page and with files attached that are kept apart from the code. Our README links its downloads there.

On the website:

1. Open your repository, then **Releases**, then **Draft a new release**.
2. Choose a tag name such as `v1.0`, and write a title and a short description.
3. Drag the files into the box: the 8K film, the 4K film and the zip.
4. Press **Publish release**.

Or from the command line, with the `gh` tool:

```bash
gh release create v1.0 \
  delivery/cinematic_city_FULLRES_hevc10.mp4 delivery/cinematic_city_4K_h264.mp4 Cinematic_City.zip \
  --title "Cinematic City" --notes "8K and 4K film, and the full Blender scene"
```

A published release can be seen by anyone. Look at everything as a stranger first, then press the button.

## Part F: credit

If your shot was made by recreating someone else's, say so, and keep their name on it. Ours recreates the composition, the street layout and the camera move of "CINEMATIC CITY" by Abrar Ahmed (wired_sloth), itself inspired by Unit Image's trailer "The Division: Yesterday". Every model, texture and animation in ours was newly made, and none of that footage is in the repository. The five New York photographs we studied were used only to see how real surfaces look, and they are not published either.

A few practical rules we followed, and recommend:

- **Credit in three places:** the repository README, the readme inside the scene file, and the description of any video you upload.
- **Do not publish the reference.** Not the clip, not the stills, not the screenshots. Put them in a folder that is not part of the repository.
- **Check the signs.** No real brand belongs on them without permission. Check the words too: several of ours turned out to repeat the wording of signs in the original film, so our credits say that. Better to write your own.
- **Say what is less than perfect.** A short honest list is more convincing than silence. Ours is at the end of [chapter 14](14-mistakes.md#what-is-still-less-than-perfect).

## Checklist

- [ ] `verify.py` reports `bad []`, a small largest brightness step, and similar means across batches
- [ ] Both files encoded: the full-size master and a 4K H.264
- [ ] The delivered files read with `ffprobe`, a frame pulled out and compared with its PNG, and both played to the end in a real player
- [ ] If sharing the scene: textures packed, steam slimmed, paths rewritten, orphans purged
- [ ] The saved `.blend` searched for your user name and home folder, with no matches
- [ ] A README inside the file and beside it, with the Blender version, hardware needs and the "looks cleaner than the film" note
- [ ] The zip unpacked in an unrelated folder and a frame rendered, as a stranger would
- [ ] Big files attached to a release and not committed to the repository
- [ ] The inspiration credited in every place

Next: [Chapter 13, Make your own](13-make-your-own.md)
