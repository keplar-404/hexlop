---
name: plain-language-letters
tags: legal, language
when_to_use: Writes legal letters in easy words. For example: "Clients don't understand legal letters." Reference: DEPRECATED — use `/client-letter` for routine correspondence or `/status client` for substantive updates. Split into two more focused skills during the v2 rebuild. Kept as a redirect for migration.
license: Apache-2.0, see LICENSE. By Anthropic, from github.com/anthropics/claude-for-legal (4a6c651). Changed for Hexlop.
---

# [DEPRECATED] Plain-Language Letters → see `/client-letter` and `/status client`

This skill was split during the v2 rebuild:

- **Routine correspondence** (appointment confirms, document requests, brief
  "we filed it" updates) → `skills/client-letter/` — use `/client-letter [type]`

- **Substantive client status updates** → `skills/status/` in client-facing
  mode — use `/status client`

Both apply the plain-language standards (reading level, no jargon) from CLAUDE.md.

See the respective SKILL.md files for full workflows.
