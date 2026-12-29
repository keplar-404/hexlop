---
name: freeform-canvas
tags: video, video-style, animation
when_to_use: One big whiteboard that changes while you talk. For example: "I want to explain step by step."
license: MIT, see LICENSE. By Oil Video contributors, from github.com/oil-oil/oil-video (c17137b). Changed for Hexlop.
---

# On Hexlop's computer (this part wins over the text below)

- Copy this skill to the computer first: `get_skill` with `to_computer: true`. It is then in `~/.skills/freeform-canvas`.
- Start every `computer_shell` command of this work with `. ~/.skills/setup.sh node`. The first time it installs what is missing. Don't install these again.
- 2 big files (pictures, sound, sample data) are not in the copy. Only if you need them: `curl -fsSL https://codeload.github.com/oil-oil/oil-video/tar.gz/c17137b910bee955a3a50fcb955dc1df9834de57 | tar -xz -C ~/.skills/freeform-canvas --strip-components=5 --skip-old-files --wildcards '*/skills/oil-video/styles/freeform-canvas/*'`

# 无边白板

先想第一眼观众会等哪件事发生，再凑近让他看见哪一下改变了局面，退远看见影响了多大一片。讲到什么再添什么，添上的留着。以平面为主，讲堆了多高、有多少时才斜一次镜头。

先读 [VIDEO_STYLE.md](VIDEO_STYLE.md)，再看 [steps.jpg](steps.jpg) 和 `signature.mp4` 的远近、影子和手感，别照抄里面的题目和东西。参考数值在 [style.tokens.json](style.tokens.json)。真实产品保持原貌。

在 Oil Video 安装目录运行。STYLE 指向本包目录，PROJ 指向项目目录，RATIO 使用约定画幅。先套用风格，草图和动画都按说明做，什么时候给人看、什么时候出片，按 Oil Video 主流程。

```sh
node kit/oil.mjs style use "$PROJ" --style "$STYLE"
node kit/oil.mjs style cues "$PROJ"
node kit/oil.mjs deliver "$PROJ" --ratio "$RATIO" --style "$STYLE"
node kit/oil.mjs look "$PROJ/out/final.mp4"
```
