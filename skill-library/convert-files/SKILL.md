---
name: convert-files
tags: file-conversion
when_to_use: Changes video, sound, photo, book and office files to another type. For example: "My file does not open here." Convert files between formats - video, audio, images, PDFs, documents, e-books, subtitles, data and archives (for example HEIC to JPG, MOV to MP4, video to MP3, Word to PDF, PDF to images). Use when the user asks to convert, export, extract audio from, or change the format of a file.
license: MIT, see LICENSE. By Converter Studio, from github.com/tariksucu/converter-studio (7a6fbd5). Changed for Hexlop.
---

# On Hexlop's computer (this part wins over the text below)

- Copy this skill to the computer first: `get_skill` with `to_computer: true`. It is then in `~/.skills/convert-files`.
- Start every `computer_shell` command of this work with `. ~/.skills/setup.sh pandoc imagemagick`. The first time it installs what is missing. Don't install these again.
- Your `file_tool` already does the common changes.

# Converting files

## How

Use local tools when they are installed; see [references/recipes.md](references/recipes.md) for commands per format. Check with `command -v ffmpeg magick libreoffice pandoc`. Never overwrite the original file: write the result next to it with the new extension.

## Good practice

- Only send files the user asked to convert. Do not upload private documents to any service without the user's go-ahead.
- Keep the original name, change only the extension (`talk.mov` → `talk.mp4`).
- Say what changed: format, size, and anything lost (for example transparency when converting PNG to JPG, or formatting when converting PDF to text).
