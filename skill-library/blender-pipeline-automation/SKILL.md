---
name: blender-pipeline-automation
tags: file-conversion
when_to_use: Converts a folder of 3D files. For example: "My 3D files are the wrong type." Batch convert a folder of FBX, GLB, OBJ, USD or .blend files in headless Blender. Inventory a library, run a skill over multiple files, shard a job or diagnose CLI and CI automation.
license: MIT, see LICENSE. By EL4CTEO, from github.com/EL4CTEO/blender-skills (d26a132). Changed for Hexlop.
---

# On Hexlop's computer (this part wins over the text below)

- Copy this skill to the computer first: `get_skill` with `to_computer: true`. It is then in `~/.skills/blender-pipeline-automation`.
- Start every `computer_shell` command of this work with `. ~/.skills/setup.sh blender`. The first time it installs what is missing. Don't install these again.
- There is no `blender-asset-qa` here: check the result by eye on a preview render.
- Copy these too, its scripts are used here: `blender-core`.

# Batch jobs in Blender

Use `batch_process` in a **separate background process**. It replaces the open scene per input. Run a small representative subset first, including one difficult asset with external textures, linked data or a rig. Record `env_report` build and version alongside the job.

## Select the operation

Run from the checkout or substitute installed script paths. Quote globs so the tool expands them. Directories are recursive. The default inventory accepts .blend, FBX, glTF/GLB, OBJ, STL, PLY, USD variants and Alembic.

```bash
python3 ~/.skills/blender-core/scripts/run_in_blender.py --tool batch_process -- --in library/ --op report
python3 ~/.skills/blender-core/scripts/run_in_blender.py --tool batch_process -- --in "source/**/*.fbx" --op convert --to glb --out converted/
python3 ~/.skills/blender-core/scripts/run_in_blender.py --tool batch_process --require-pass -- --in "source/*.blend" --op script --script skills/blender-asset-qa/scripts/qa_check.py --kwargs '{"profile":"game"}'
```

- **Report** — compare file count with the requested scope. The inventory includes triangles, material count, images, missing image paths and actions. Open a representative file to investigate unusual values.
- **Convert** — target `glb`, `fbx`, `obj`, `stl`, `usd`, `usdz` or `blend`. Use `--set key=value` for exporter numbers, booleans or strings. These are Blender exporter arguments. For engine-specific settings use `blender-export-pipelines`. Open a result with `check_export` before processing the full library.
- **Script** — use a trusted module with `run(**kwargs)` returning a dictionary. Query its `-- --help` and use `dest` keys in the JSON object. Set `objects` explicitly when a file's saved selection could narrow the scope. Without `--save-to` scene edits disappear. A script may still write files itself.

## Preserve inputs and evidence

1. Give each source a unique basename. Choose a separate empty output directory outside the input tree. Conversions without `--out` write beside the input. The tool rejects paths that collide with collected inputs or another planned output, across all shards. Existing unrelated outputs may be replaced. Check nested script destinations separately.
2. Use absolute paths for batch roots, scripts and shared resources. Inside per-file operations, `//` resolves against the opened .blend. An interchange import starts with an empty unsaved scene. WSL users targeting a Windows Blender must supply Windows-visible paths inside JSON.
3. Read one JSON record per file and the final summary. `failed` lists execution errors. `rejected` lists failed checks. An executed check with `pass=false` may still produce a working copy. Treat that copy as diagnostic. With `--require-pass`, exit 3 means the final check did not pass. Missing summary or a nonzero process status means the job needs review.
4. For parallel work give each process the same frozen input list and one distinct `--shard 0/2` or `--shard 1/2`. Start with two workers and watch RAM, VRAM and disk. Compare the union of completed file paths with the input inventory. Retry failed paths separately after resolving the cause.

## Reproduce a failure

Run just that input under the same `BLENDER_EXE`, OCIO configuration and device. Place Blender flags before the script and tool flags after the separator.

```bash
blender -b --factory-startup sample.blend --python-exit-code 1 -P skills/blender-asset-qa/scripts/qa_check.py -- --profile game
```

For custom code, discard all datablock references after file changes. Resolve linked files with `bpy.path.abspath(path, library=id.library)`. Use `bpy.data.libraries.write` for selected datablocks or `bpy.ops.wm.save_as_mainfile(filepath=path, copy=True)` for a checkpoint. Verify the saved file in a fresh process. For jobs with persistent handlers, expensive caches or different dependencies, isolate each input in its own Blender process.
