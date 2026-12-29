# Skill library

Hexlop's own skills, for every user. The agent finds them with three tools:

1. `get_tag_list()`: every tag in use.
2. `find_skill({ tags })`: the id and `when_to_use` of each skill with any of these tags, best match first.
3. `get_skill({ skill_id })`: the full skill and the list of its other files.

While this folder has no skills, the agent doesn't see these tools.

## Add a skill

Make a folder here. Its name is the skill's id: small letters, digits and `-`.

```
skill-library/
└── office-xlsx/
    ├── SKILL.md              needed
    ├── references/…          guides, read with get_skill({ skill_id, file })
    ├── scripts/…             any other folders and files: copied to the user's
    └── templates/…           computer with get_skill({ skill_id, to_computer: true })
```

`SKILL.md` starts with:

```
---
name: Excel maker
tags: office, xlsx
when_to_use: Use when the user wants to make or edit an Excel file.
---
```

- Each of the three goes on one line. The agent chooses by `when_to_use` alone and sees its first 240 letters, so say exactly when, first.
- Reuse a tag that exists before making a new one.
- Limits: 300 files and 10 MB for a skill, 100 MB for the whole folder. Past that, move the big files to R2.
- The computer has Python 3.10 (`python3`), Chrome, LibreOffice, `ffmpeg` and `pdftotext`. For more, the skill says: start each command with `. ~/.skills/setup.sh node blender`. `setup.sh` in this folder knows `node`, `blender`, `manim`, `latex`, `uv`, `imagemagick` and `python3.12`; any other name is an Ubuntu package. Installed on first use, one copy for all agents. It also turns off the usage reports of these programs.
- A skill with its own locked packages brings its own `setup.sh` (`office-docx/` shows how).
- Someone else's skill: read all of it first. Its licence must allow selling a product with it; tools under AGPL or with a price for companies (PyMuPDF, Ghostscript, Remotion) stay out. Take out ads, usage reports and self-updates. Keep its `LICENSE` in the folder and add the author to `credits.json`, which the page `/skill-credits` shows.

Run `bun test test/skill-library.test.ts` in `apps/ai-agent`; it says what is wrong. New skills go live with the next deploy.
